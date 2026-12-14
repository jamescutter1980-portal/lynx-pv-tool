<?php
/**
 * Signed map tiles. Keys stay on the server. Imagery is not stored.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Tiles {
    const LINK_TTL = 3600;
    const BASEMAP_TTL = 2592000;
    const BROWSER_DAY = 86400;
    const TILES_PER_MINUTE = 600;
    const COUNT_BATCH = 50;
    const COUNT_FLUSH_SECONDS = 180;
    const ZOOM_MIN = 0;
    const ZOOM_MAX = 22;
    const BASEMAP_ZOOM_MIN = 7;
    const BASEMAP_ZOOM_MAX = 16;

    /**
     * @return string
     */
    public static function secret() {
        $salt = function_exists('wp_salt') ? wp_salt('auth') : 'lynx-pv-tool-tiles';
        return hash_hmac('sha256', 'lynx-pv-tool-tiles', $salt);
    }

    /**
     * @param int|string $exp
     */
    public static function signature($exp, $secret) {
        return hash_hmac('sha256', 'tiles|' . (int) $exp, (string) $secret);
    }

    /**
     * @param mixed $exp
     * @param mixed $sig
     */
    public static function signature_ok($exp, $sig, $now, $secret) {
        if (!is_string($secret) || $secret === '' || !is_string($sig) || $sig === '') {
            return false;
        }
        if (!is_numeric($exp)) {
            return false;
        }
        $expires = (int) $exp;
        if ($expires <= 0 || $expires < (int) $now) {
            return false;
        }
        return hash_equals(self::signature($expires, $secret), $sig);
    }

    /**
     * Empty string when the tile address is valid.
     *
     * @param mixed $layer
     * @param mixed $z
     * @param mixed $x
     * @param mixed $y
     */
    public static function reject_reason($layer, $z, $x, $y) {
        if ($layer !== 'basemap' && $layer !== 'imagery') {
            return 'layer';
        }
        if (!self::whole_number($z) || !self::whole_number($x) || !self::whole_number($y)) {
            return 'tile';
        }
        $zoom = (int) $z;
        if ($zoom < self::ZOOM_MIN || $zoom > self::ZOOM_MAX) {
            return 'zoom';
        }
        $column = (int) $x;
        $row = (int) $y;
        $span = 1 << $zoom;
        if ($column < 0 || $row < 0 || $column >= $span || $row >= $span) {
            return 'tile';
        }
        if ($layer === 'basemap' && ($zoom < self::BASEMAP_ZOOM_MIN || $zoom > self::BASEMAP_ZOOM_MAX)) {
            return 'zoom';
        }
        return '';
    }

    /**
     * @param mixed $value
     */
    private static function whole_number($value) {
        if (is_int($value)) {
            return $value >= 0;
        }
        return is_string($value) && $value !== '' && ctype_digit($value);
    }

    /**
     * @return array{status: int, message: string}
     */
    public static function upstream_failure($status) {
        $status = (int) $status;
        if ($status === 401 || $status === 403) {
            return array('status' => 502, 'message' => 'The tile source rejected the key.');
        }
        if ($status === 429) {
            return array('status' => 503, 'message' => 'The tile source is busy.');
        }
        return array('status' => 502, 'message' => 'The tile source did not return a map image.');
    }

    /**
     * Imagery may be cached in the browser only as far as Esri's own header allows,
     * and only for this visitor. A missing or private header is not widened.
     */
    public static function imagery_cache_control($upstream) {
        $header = strtolower(trim((string) $upstream));
        if ($header === '' || strpos($header, 'no-store') !== false || strpos($header, 'no-cache') !== false || strpos($header, 'private') !== false) {
            return 'private, max-age=0';
        }
        if (preg_match('/max-age=(\d+)/', $header, $match)) {
            $age = min((int) $match[1], self::BROWSER_DAY);
            return 'private, max-age=' . $age;
        }
        return 'private, max-age=0';
    }

    public static function image_type($header) {
        $type = strtolower(trim(explode(';', (string) $header)[0]));
        if (strpos($type, 'image/') === 0) {
            return $type;
        }
        return '';
    }

    public static function cache_is_fresh($mtime, $now) {
        $mtime = (int) $mtime;
        $now = (int) $now;
        return $mtime > 0 && ($now - $mtime) < self::BASEMAP_TTL && $mtime <= $now + 60;
    }

    /**
     * @param array{month?: string, total?: int, pending?: int, touched?: int} $row
     * @return array{month: string, total: int, pending: int, touched: int, flushed: bool}
     */
    public static function next_count($row, $now, $batch = self::COUNT_BATCH, $flush_seconds = self::COUNT_FLUSH_SECONDS) {
        $month = gmdate('Y-m', (int) $now);
        $stored_month = isset($row['month']) ? (string) $row['month'] : '';
        $total = $stored_month === $month ? (int) ($row['total'] ?? 0) : 0;
        $pending = $stored_month === $month ? (int) ($row['pending'] ?? 0) : 0;
        $touched = $stored_month === $month ? (int) ($row['touched'] ?? 0) : 0;
        $pending += 1;
        $flushed = false;
        if ($pending >= (int) $batch || ($touched > 0 && ((int) $now - $touched) >= (int) $flush_seconds)) {
            $total += $pending;
            $pending = 0;
            $touched = (int) $now;
            $flushed = true;
        }
        return array(
            'month' => $month,
            'total' => $total,
            'pending' => $pending,
            'touched' => $touched > 0 ? $touched : (int) $now,
            'flushed' => $flushed,
        );
    }

    /**
     * @return array{allowed: bool, count: int, retry_after: int}
     */
    public static function file_allow($path, $now, $limit, $window) {
        $now = (int) $now;
        $limit = (int) $limit;
        $window = (int) $window;
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        $handle = fopen($path, 'c+');
        if ($handle === false) {
            return array('allowed' => true, 'count' => 0, 'retry_after' => 0);
        }
        flock($handle, LOCK_EX);
        $raw = stream_get_contents($handle);
        $row = json_decode((string) $raw, true);
        $count = is_array($row) ? (int) ($row['count'] ?? 0) : 0;
        $start = is_array($row) ? (int) ($row['start'] ?? 0) : 0;
        if ($start <= 0 || ($now - $start) >= $window) {
            $count = 1;
            $start = $now;
        } else {
            $count += 1;
        }
        rewind($handle);
        ftruncate($handle, 0);
        fwrite($handle, (string) json_encode(array('count' => $count, 'start' => $start)));
        fflush($handle);
        flock($handle, LOCK_UN);
        fclose($handle);
        $allowed = $count <= $limit;
        return array(
            'allowed' => $allowed,
            'count' => $count,
            'retry_after' => $allowed ? 0 : max(1, $window - ($now - $start)),
        );
    }

    /**
     * @return array{month: string, total: int, pending: int, shown: int}
     */
    public static function record_count($path, $now) {
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        $handle = fopen($path, 'c+');
        if ($handle === false) {
            return array('month' => gmdate('Y-m', (int) $now), 'total' => 0, 'pending' => 0, 'shown' => 0);
        }
        flock($handle, LOCK_EX);
        $raw = stream_get_contents($handle);
        $row = json_decode((string) $raw, true);
        $next = self::next_count(is_array($row) ? $row : array(), $now);
        unset($next['flushed']);
        rewind($handle);
        ftruncate($handle, 0);
        fwrite($handle, (string) json_encode($next));
        fflush($handle);
        flock($handle, LOCK_UN);
        fclose($handle);
        $next['shown'] = (int) $next['total'] + (int) $next['pending'];
        return $next;
    }

    /**
     * @return array{month: string, total: int, pending: int, shown: int}
     */
    public static function read_count($path, $now) {
        if (!is_file($path)) {
            return array('month' => gmdate('Y-m', (int) $now), 'total' => 0, 'pending' => 0, 'shown' => 0);
        }
        $row = json_decode((string) file_get_contents($path), true);
        if (!is_array($row) || (string) ($row['month'] ?? '') !== gmdate('Y-m', (int) $now)) {
            return array('month' => gmdate('Y-m', (int) $now), 'total' => 0, 'pending' => 0, 'shown' => 0);
        }
        $total = (int) ($row['total'] ?? 0);
        $pending = (int) ($row['pending'] ?? 0);
        return array('month' => (string) $row['month'], 'total' => $total, 'pending' => $pending, 'shown' => $total + $pending);
    }

    public static function os_key() {
        return defined('LYNX_PV_TOOL_OS_KEY') && is_string(LYNX_PV_TOOL_OS_KEY) ? trim(LYNX_PV_TOOL_OS_KEY) : '';
    }

    public static function esri_key() {
        return defined('LYNX_PV_TOOL_ESRI_KEY') && is_string(LYNX_PV_TOOL_ESRI_KEY) ? trim(LYNX_PV_TOOL_ESRI_KEY) : '';
    }

    /**
     * @return array<string, mixed>
     */
    public static function public_config($os_key, $esri_key, $now, $rest_root, $secret) {
        $exp = (int) $now + self::LINK_TTL;
        $sig = self::signature($exp, $secret);
        $year = gmdate('Y', (int) $now);
        $os = trim((string) $os_key) !== '';
        $esri = trim((string) $esri_key) !== '';
        return array(
            'basemap' => array(
                'available' => $os,
                'url' => $os ? self::template($rest_root, 'basemap', $exp, $sig) : '',
                'attribution' => 'Contains OS data © Crown copyright and database right ' . $year,
                'minZoom' => self::BASEMAP_ZOOM_MIN,
                'maxZoom' => self::BASEMAP_ZOOM_MAX,
            ),
            'imagery' => array(
                'available' => $esri,
                'url' => $esri ? self::template($rest_root, 'imagery', $exp, $sig) : '',
                'attribution' => 'Esri, Vantor, Earthstar Geographics, and the GIS User Community',
                'maxZoom' => 19,
            ),
            'expiresAt' => $exp,
        );
    }

    public static function template($rest_root, $layer, $exp, $sig) {
        $root = rtrim((string) $rest_root, '/');
        $path = $root . '/' . $layer . '/{z}/{x}/{y}';
        $path = str_replace(array('%7B', '%7D', '%7b', '%7d'), array('{', '}', '{', '}'), $path);
        $joiner = strpos($path, '?') === false ? '?' : '&';
        return $path . $joiner . 'exp=' . rawurlencode((string) (int) $exp) . '&sig=' . rawurlencode((string) $sig);
    }

    /**
     * @param mixed $value
     */
    public static function warn_level($value) {
        $text = trim((string) $value);
        if ($text === '' || !ctype_digit($text)) {
            return 0;
        }
        return (int) $text;
    }

    /**
     * @return WP_REST_Response
     */
    public static function serve($request) {
        $layer = (string) $request->get_param('layer');
        $z = (string) $request->get_param('z');
        $x = (string) $request->get_param('x');
        $y = (string) $request->get_param('y');
        $reason = self::reject_reason($layer, $z, $x, $y);
        if ($reason !== '') {
            return Lynx_Pv_Tool_Rest::error('That map tile is not available.', 400, 'tile_' . $reason);
        }
        $now = time();
        if (!self::signature_ok($request->get_param('exp'), (string) $request->get_param('sig'), $now, self::secret())) {
            return Lynx_Pv_Tool_Rest::error('This map link has expired.', 403, 'tile_forbidden');
        }
        $limited = self::limit_request();
        if ($limited instanceof WP_REST_Response) {
            return $limited;
        }
        $key = $layer === 'basemap' ? self::os_key() : self::esri_key();
        if ($key === '') {
            return Lynx_Pv_Tool_Rest::error('This map is not available.', 404, 'tile_unavailable');
        }
        $zoom = (int) $z;
        $column = (int) $x;
        $row = (int) $y;
        if ($layer === 'basemap') {
            $cached = self::basemap_file($zoom, $column, $row);
            if (is_file($cached) && self::cache_is_fresh((int) filemtime($cached), $now)) {
                self::note($layer, $now);
                self::send_file($cached, 'image/png', 'public, max-age=' . self::BROWSER_DAY);
            }
        }
        $fetched = self::fetch_upstream($layer, $zoom, $column, $row, $key);
        if (isset($fetched['failure'])) {
            $failure = $fetched['failure'];
            return Lynx_Pv_Tool_Rest::error($failure['message'], $failure['status'], 'tile_upstream');
        }
        if ($layer === 'basemap') {
            self::store_basemap($cached, $fetched['body']);
            $cache = 'public, max-age=' . self::BROWSER_DAY;
        } else {
            $cache = self::imagery_cache_control($fetched['cache']);
        }
        self::note($layer, $now);
        self::send_body($fetched['body'], $fetched['type'], $cache);
    }

    /**
     * @return WP_REST_Response|null
     */
    private static function limit_request() {
        $trust = '';
        if (class_exists('Lynx_Pv_Tool_Options') && function_exists('get_option')) {
            $settings = Lynx_Pv_Tool_Options::get();
            $trust = (string) ($settings['trust_proxy_header'] ?? '');
        }
        $ip = Lynx_Pv_Tool_Rate_Limiter::client_address($_SERVER, $trust);
        $key = substr(Lynx_Pv_Tool_Rate_Limiter::hash_ip('tiles|' . $ip), 0, 40);
        $decision = self::file_allow(self::storage_dir() . '/rate/' . $key . '.json', time(), self::TILES_PER_MINUTE, 60);
        if ($decision['allowed']) {
            return null;
        }
        return Lynx_Pv_Tool_Rest::error('Too many map tiles. Wait a moment and try again.', 429, 'rate_limited', $decision['retry_after']);
    }

    private static function storage_dir() {
        $base = '';
        if (function_exists('wp_upload_dir')) {
            $uploads = wp_upload_dir(null, false);
            if (is_array($uploads) && empty($uploads['error']) && !empty($uploads['basedir'])) {
                $base = (string) $uploads['basedir'];
            }
        }
        if ($base === '') {
            $base = sys_get_temp_dir();
        }
        return rtrim($base, '/\\') . '/lynx-pv-tool-tiles';
    }

    private static function basemap_file($z, $x, $y) {
        return self::storage_dir() . '/basemap/' . $z . '/' . $x . '/' . $y . '.png';
    }

    private static function count_file($layer) {
        return self::storage_dir() . '/counts/' . $layer . '.json';
    }

    private static function note($layer, $now) {
        self::record_count(self::count_file($layer), $now);
    }

    /**
     * @param string $key
     * @return array{body: string, type: string, cache: string}|array{failure: array{status: int, message: string}}
     */
    private static function fetch_upstream($layer, $z, $x, $y, $key) {
        if ($layer === 'basemap') {
            $url = 'https://api.os.uk/maps/raster/v1/zxy/Light_3857/' . $z . '/' . $x . '/' . $y . '.png?key=' . rawurlencode($key);
        } else {
            $url = 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/' . $z . '/' . $y . '/' . $x . '?token=' . rawurlencode($key);
        }
        if (!function_exists('wp_remote_get')) {
            return array('failure' => self::upstream_failure(502));
        }
        $response = wp_remote_get($url, array(
            'timeout' => 8,
            'redirection' => 2,
            'headers' => array('Accept' => 'image/png,image/jpeg,image/*'),
        ));
        if (is_wp_error($response)) {
            return array('failure' => self::upstream_failure(502));
        }
        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status !== 200) {
            return array('failure' => self::upstream_failure($status));
        }
        $type = self::image_type((string) wp_remote_retrieve_header($response, 'content-type'));
        $body = (string) wp_remote_retrieve_body($response);
        if ($type === '' || $body === '') {
            return array('failure' => self::upstream_failure(502));
        }
        return array(
            'body' => $body,
            'type' => $type,
            'cache' => (string) wp_remote_retrieve_header($response, 'cache-control'),
        );
    }

    private static function store_basemap($path, $body) {
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        file_put_contents($path, $body, LOCK_EX);
    }

    private static function send_file($path, $type, $cache) {
        header('Content-Type: ' . $type);
        header('Cache-Control: ' . $cache);
        header('X-Robots-Tag: noindex');
        readfile($path);
        exit;
    }

    private static function send_body($body, $type, $cache) {
        header('Content-Type: ' . $type);
        header('Cache-Control: ' . $cache);
        header('X-Robots-Tag: noindex');
        echo $body;
        exit;
    }

    /**
     * @return array{basemap: int, imagery: int}
     */
    public static function month_counts() {
        $now = time();
        return array(
            'basemap' => self::read_count(self::count_file('basemap'), $now)['shown'],
            'imagery' => self::read_count(self::count_file('imagery'), $now)['shown'],
        );
    }
}
