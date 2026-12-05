<?php
/**
 * Input validation shared by the REST handlers. No WordPress functions are required.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Schema {
    const ROLES = array('owner', 'landlord', 'developer', 'facilities', 'consultant', 'other');
    const INTERESTS = array('design', 'installation', 'om', 'inherited');
    const TIMESCALES = array('', 'exploring', 'm12', 'm6', 'now');
    const SITE_TYPES = array('warehouse', 'industrial', 'office', 'retail', 'education', 'healthcare', 'leisure', 'agricultural', 'other');
    const MOUNTS = array('building', 'free');

    public static function is_postcode($value) {
        return (bool) preg_match('/^(GIR\s?0AA|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})$/i', trim((string) $value));
    }

    public static function normalise_postcode($value) {
        $stripped = preg_replace('/\s+/', '', trim((string) $value));
        return strtoupper(is_string($stripped) ? $stripped : '');
    }

    public static function postcodes_url($normalised) {
        return 'https://api.postcodes.io/postcodes/' . rawurlencode((string) $normalised);
    }

    /**
     * @param mixed $data
     * @return array<string, mixed>|null
     */
    public static function parse_postcodes($data) {
        if (!is_array($data) || (int) ($data['status'] ?? 0) !== 200 || !isset($data['result']) || !is_array($data['result'])) {
            return null;
        }
        $row = $data['result'];
        if (!isset($row['latitude'], $row['longitude'], $row['country'])) {
            return null;
        }
        return array(
            'postcode' => (string) ($row['postcode'] ?? ''),
            'lat' => (float) $row['latitude'],
            'lon' => (float) $row['longitude'],
            'country' => (string) $row['country'],
            'adminDistrict' => (string) ($row['admin_district'] ?? ''),
        );
    }

    /**
     * @param array<string, mixed> $query
     */
    public static function pvgis_url($query) {
        return 'https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?' . http_build_query(
            array(
                'lat' => $query['lat'],
                'lon' => $query['lon'],
                'peakpower' => $query['peakpower'],
                'loss' => $query['loss'],
                'angle' => $query['angle'],
                'aspect' => $query['aspect'],
                'mountingplace' => $query['mountingplace'],
                'pvtechchoice' => $query['pvtechchoice'],
                'usehorizon' => $query['usehorizon'],
                'outputformat' => 'json',
            )
        );
    }

    /**
     * Peak power is part of the key because PVGIS energy scales with it.
     * The brief's cache tuple did not list it; omitting it would reuse a 1 kWp response for any size.
     * The far-horizon switch is part of the key too: without it, an answer asked for with the
     * horizon off would be served for the same place for the life of the cache.
     *
     * @param array<string, mixed> $query
     */
    public static function yield_cache_material($query) {
        return implode(
            '|',
            array(
                number_format((float) $query['lat'], 2, '.', ''),
                number_format((float) $query['lon'], 2, '.', ''),
                number_format((float) $query['peakpower'], 2, '.', ''),
                number_format((float) $query['angle'], 1, '.', ''),
                number_format((float) $query['aspect'], 1, '.', ''),
                number_format((float) $query['loss'], 1, '.', ''),
                (string) $query['mountingplace'],
                (string) $query['pvtechchoice'],
                'PVcalc',
                ((int) ($query['usehorizon'] ?? 1)) === 1 ? 'horizon' : 'no-horizon',
            )
        );
    }

    /**
     * @param mixed $data
     * @return array<string, mixed>|null
     */
    public static function parse_pvgis($data) {
        if (!is_array($data)) {
            return null;
        }
        $fixed = $data['outputs']['totals']['fixed'] ?? null;
        if (!is_array($fixed) || !isset($fixed['E_y']) || !is_numeric($fixed['E_y'])) {
            return null;
        }
        $rows = $data['outputs']['monthly']['fixed'] ?? array();
        $monthly = array();
        if (is_array($rows) && $rows !== array()) {
            for ($month = 1; $month <= 12; $month++) {
                $found = null;
                foreach ($rows as $row) {
                    if (is_array($row) && (int) ($row['month'] ?? 0) === $month && isset($row['E_m']) && is_numeric($row['E_m'])) {
                        $found = (float) $row['E_m'];
                        break;
                    }
                }
                if ($found === null) {
                    $monthly = array();
                    break;
                }
                $monthly[] = $found;
            }
        }
        $meteo = $data['inputs']['meteo_data'] ?? array();
        return array(
            'eY' => (float) $fixed['E_y'],
            'sdY' => isset($fixed['SD_y']) && is_numeric($fixed['SD_y']) ? (float) $fixed['SD_y'] : null,
            'monthly' => $monthly,
            'radiationDb' => is_array($meteo) ? (string) ($meteo['radiation_db'] ?? '') : '',
            'yearMin' => is_array($meteo) && isset($meteo['year_min']) ? (int) $meteo['year_min'] : null,
            'yearMax' => is_array($meteo) && isset($meteo['year_max']) ? (int) $meteo['year_max'] : null,
        );
    }

    /**
     * @param array<string, mixed> $plane
     * @param array<string, float|null> $bounds
     * @return array<string, mixed>
     */
    public static function normalise_plane($plane, $bounds) {
        $errors = array();
        $lat = isset($plane['lat']) ? (float) $plane['lat'] : null;
        $lon = isset($plane['lon']) ? (float) $plane['lon'] : null;
        if ($lat === null || $lon === null || !self::in_uk($lat, $lon, $bounds)) {
            $errors[] = 'location';
        }
        $peak = isset($plane['peakpower']) ? (float) $plane['peakpower'] : 0;
        $max_kwp = $bounds['maxKwp'] ?? 100000;
        if ($peak <= 0 || $peak > $max_kwp) {
            $errors[] = 'peakpower';
        }
        $loss = isset($plane['loss']) ? (float) $plane['loss'] : null;
        $loss_min = $bounds['lossMin'] ?? 5;
        $loss_max = $bounds['lossMax'] ?? 30;
        if ($loss === null || $loss < $loss_min || $loss > $loss_max) {
            $errors[] = 'loss';
        }
        $angle = isset($plane['angle']) ? (float) $plane['angle'] : null;
        $pitch_max = $bounds['pitchMax'] ?? 70;
        if ($angle === null || $angle < 0 || $angle > $pitch_max) {
            $errors[] = 'angle';
        }
        $aspect = isset($plane['aspect']) ? (float) $plane['aspect'] : null;
        if ($aspect === null || $aspect < -180 || $aspect > 180) {
            $errors[] = 'aspect';
        }
        $mount = (string) ($plane['mountingplace'] ?? '');
        if (!in_array($mount, self::MOUNTS, true)) {
            $errors[] = 'mounting';
        }
        $tech = (string) ($plane['pvtechchoice'] ?? '');
        if ($tech !== 'crystSi') {
            $errors[] = 'tech';
        }
        $horizon = isset($plane['usehorizon']) ? (int) $plane['usehorizon'] : 1;
        if ($errors !== array()) {
            return array('ok' => false, 'errors' => $errors);
        }
        return array(
            'ok' => true,
            'errors' => array(),
            'query' => array(
                'lat' => round((float) $lat, 2),
                'lon' => round((float) $lon, 2),
                'peakpower' => round($peak, 2),
                'loss' => round((float) $loss, 1),
                'angle' => round((float) $angle, 1),
                'aspect' => round((float) $aspect, 1),
                'mountingplace' => $mount,
                'pvtechchoice' => 'crystSi',
                'usehorizon' => $horizon === 1 ? 1 : 0,
            ),
        );
    }

    /**
     * @param array<string, float|null> $bounds
     */
    public static function in_uk($lat, $lon, $bounds) {
        $lat_min = $bounds['latMin'] ?? 49.8;
        $lat_max = $bounds['latMax'] ?? 60.9;
        $lon_min = $bounds['lonMin'] ?? -8.7;
        $lon_max = $bounds['lonMax'] ?? 1.8;
        return $lat >= $lat_min && $lat <= $lat_max && $lon >= $lon_min && $lon <= $lon_max;
    }

    /**
     * @param array<string, mixed> $input
     * @param array<string, float|null> $bounds
     * @param array<string, string> $hashes
     * @return array<string, mixed>
     */
    public static function validate_lead($input, $now, $bounds, $hashes, $allow_agricultural) {
        $errors = array();
        $honeypot = trim((string) ($input['honeypot'] ?? ''));
        if ($honeypot !== '') {
            $errors[] = 'honeypot';
        }
        $rendered = isset($input['formRenderedAt']) ? (int) $input['formRenderedAt'] : 0;
        $elapsed = $now - (int) floor($rendered / 1000);
        if ($rendered <= 0 || $elapsed < 3 || $elapsed > 86400) {
            $errors[] = 'timing';
        }
        $contact = is_array($input['contact'] ?? null) ? $input['contact'] : array();
        $name = self::plain($contact['name'] ?? '', 100);
        $organisation = self::plain($contact['organisation'] ?? '', 150);
        $role = (string) ($contact['role'] ?? '');
        $email = self::email($contact['email'] ?? '');
        $phone = self::plain($contact['phone'] ?? '', 25);
        if ($name === '') {
            $errors[] = 'name';
        }
        if ($organisation === '') {
            $errors[] = 'organisation';
        }
        if (!in_array($role, self::ROLES, true)) {
            $errors[] = 'role';
        }
        if ($email === '') {
            $errors[] = 'email';
        }
        if ($phone !== '' && (!preg_match('/^[+\d][\d\s()\-]*$/', $phone) || strlen($phone) < 7)) {
            $errors[] = 'phone';
        }
        $interests = array();
        foreach ((array) ($input['interests'] ?? array()) as $interest) {
            $interest = self::key((string) $interest);
            if (in_array($interest, self::INTERESTS, true)) {
                $interests[] = $interest;
            }
        }
        $interests = array_values(array_unique($interests));
        if ($interests === array()) {
            $errors[] = 'interests';
        }
        $timescale = (string) ($input['timescale'] ?? '');
        if (!in_array($timescale, self::TIMESCALES, true)) {
            $errors[] = 'timescale';
        }
        $message = self::plain($input['message'] ?? '', 2000);
        if (strlen((string) ($input['message'] ?? '')) > 4000) {
            $errors[] = 'message';
        }
        $wording = is_array($input['wording'] ?? null) ? $input['wording'] : array();
        foreach (array('privacy', 'marketing', 'nzc') as $key) {
            if ((string) ($wording[$key] ?? '') !== (string) ($hashes[$key] ?? '')) {
                $errors[] = 'wording';
                break;
            }
        }
        $site = is_array($input['site'] ?? null) ? $input['site'] : array();
        $postcode = self::normalise_postcode($site['postcode'] ?? '');
        if (!self::is_postcode($postcode)) {
            $errors[] = 'postcode';
        }
        $lat = isset($site['lat']) ? (float) $site['lat'] : 0;
        $lon = isset($site['lon']) ? (float) $site['lon'] : 0;
        if (!self::in_uk($lat, $lon, $bounds)) {
            $errors[] = 'location';
        }
        $site_type = self::key((string) ($site['siteType'] ?? ''));
        if (!in_array($site_type, self::SITE_TYPES, true) || ($site_type === 'agricultural' && !$allow_agricultural)) {
            $errors[] = 'siteType';
        }
        $marketing = !empty($input['marketingOptIn']);
        $nzc = !empty($input['nzcReferralOptIn']);
        $ppa = !empty($input['ppaOrBillingNeeded']);
        if ($nzc && !$ppa) {
            $nzc = false;
        }
        if ($errors !== array()) {
            return array('ok' => false, 'errors' => $errors);
        }
        return array(
            'ok' => true,
            'errors' => array(),
            'flags' => array(
                'marketing' => $marketing,
                'nzc' => $nzc,
            ),
            'payload' => array(
                'schemaVersion' => 1,
                'contact' => array(
                    'name' => $name,
                    'organisation' => $organisation,
                    'role' => $role,
                    'email' => $email,
                    'phone' => $phone,
                ),
                'interests' => $interests,
                'timescale' => $timescale,
                'message' => $message,
                'marketingOptIn' => $marketing,
                'nzcReferralOptIn' => $nzc,
                'ppaOrBillingNeeded' => $ppa,
                'site' => array(
                    'name' => self::plain($site['name'] ?? '', 100),
                    'postcode' => $postcode,
                    'lat' => $lat,
                    'lon' => $lon,
                    'country' => self::plain($site['country'] ?? '', 40),
                    'siteType' => $site_type,
                ),
                'design' => self::plain_structure($input['design'] ?? array()),
                'energy' => self::plain_structure($input['energy'] ?? array()),
                'results' => self::plain_structure($input['results'] ?? array()),
                'assumptionsVersion' => self::plain($input['assumptionsVersion'] ?? '', 40),
                'consents' => array(
                    'privacyWordingHash' => (string) $hashes['privacy'],
                    'marketingWordingHash' => (string) $hashes['marketing'],
                    'nzcWordingHash' => (string) $hashes['nzc'],
                ),
            ),
        );
    }

    public static function key($value) {
        $text = strtolower((string) $value);
        if (function_exists('sanitize_key')) {
            return sanitize_key($text);
        }
        $stripped = preg_replace('/[^a-z0-9_\-]/', '', $text);
        return is_string($stripped) ? $stripped : '';
    }

    public static function notification_subject($ref) {
        $safe = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', (string) $ref));
        $template = class_exists('Lynx_Pv_Tool_Content') ? Lynx_Pv_Tool_Content::text('email.subject') : '';
        if ($template === '') {
            $template = 'PV feasibility tool request {ref}';
        }
        return str_replace('{ref}', $safe, $template);
    }

    public static function reference() {
        return 'LPV' . strtoupper(bin2hex(random_bytes(5)));
    }

    /**
     * @param mixed $value
     */
    public static function plain($value, $max) {
        $text = is_string($value) ? $value : '';
        $text = trim(strip_tags($text));
        $stripped = preg_replace('/[\x00-\x1F\x7F]/u', '', $text);
        $text = is_string($stripped) ? $stripped : '';
        if (function_exists('mb_substr')) {
            return mb_substr($text, 0, $max);
        }
        return substr($text, 0, $max);
    }

    /**
     * One cell of a CSV export. A spreadsheet reads a cell that starts with
     * = + - or @ as a formula, so text that starts that way (after any leading
     * spaces) is written with an apostrophe in front and opens as text. Plain
     * numbers are left as they are.
     *
     * @param mixed $value
     */
    public static function csv_cell($value) {
        $text = is_scalar($value) ? (string) $value : '';
        if ($text === '' || is_numeric($text)) {
            return $text;
        }
        if ($text[0] === "\t" || $text[0] === "\r") {
            return "'" . $text;
        }
        $first = ltrim($text);
        if ($first !== '' && strpos('=+-@', $first[0]) !== false) {
            return "'" . $text;
        }
        return $text;
    }

    /**
     * @param mixed $value
     */
    public static function email($value) {
        $text = trim(strip_tags((string) $value));
        if (function_exists('sanitize_email')) {
            $text = sanitize_email($text);
        }
        if (!filter_var($text, FILTER_VALIDATE_EMAIL)) {
            return '';
        }
        if (strlen($text) > 255) {
            return '';
        }
        return $text;
    }

    /**
     * Keep a bounded JSON-compatible snapshot. Drop nested surprises.
     *
     * @param mixed $value
     * @return mixed
     */
    public static function plain_structure($value, $depth = 0) {
        if ($depth > 6) {
            return null;
        }
        if (is_string($value)) {
            return self::plain($value, 500);
        }
        if (is_int($value) || is_float($value)) {
            return $value;
        }
        if (is_bool($value) || $value === null) {
            return $value;
        }
        if (!is_array($value)) {
            return null;
        }
        $clean = array();
        $count = 0;
        foreach ($value as $key => $item) {
            if ($count > 80) {
                break;
            }
            $count++;
            $safe_key = is_int($key) ? $key : self::plain((string) $key, 40);
            $clean[$safe_key] = self::plain_structure($item, $depth + 1);
        }
        return $clean;
    }

    /**
     * @param array<string, float|null> $assumptions_file is not used; bounds are passed ready.
     * @param array<string, mixed> $file
     * @return array<string, float>
     */
    public static function bounds_from($file) {
        $pick = function ($key, $fallback) use ($file) {
            if (!class_exists('Lynx_Pv_Tool_Content')) {
                return $fallback;
            }
            $value = Lynx_Pv_Tool_Content::number($file, $key);
            return $value === null ? $fallback : $value;
        };
        return array(
            'latMin' => $pick('geo.ukLatMin', 49.8),
            'latMax' => $pick('geo.ukLatMax', 60.9),
            'lonMin' => $pick('geo.ukLonMin', -8.7),
            'lonMax' => $pick('geo.ukLonMax', 1.8),
            'maxKwp' => $pick('yield.maxKwp', 100000),
            'lossMin' => $pick('loss.minPercent', 5),
            'lossMax' => $pick('loss.maxPercent', 30),
            'pitchMax' => $pick('geometry.pitchMaxDeg', 70),
        );
    }
}
