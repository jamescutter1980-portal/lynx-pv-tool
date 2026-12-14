<?php
/**
 * PVGIS 5.3 proxy. A failed call is never cached. It is replaced only in demo mode,
 * with the bundled Warrington month, and that replacement is not cached.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Yield {
    /** Seconds one request may spend asking PVGIS before it stops and says so. */
    const BUDGET_SECONDS = 20;

    /**
     * @return WP_REST_Response
     */
    public static function handle($request) {
        $limit = Lynx_Pv_Tool_Rest::limit('yield');
        if ($limit instanceof WP_REST_Response) {
            return $limit;
        }
        $body = $request->get_json_params();
        $planes = is_array($body) ? ($body['planes'] ?? null) : null;
        if (!is_array($planes) || $planes === array() || count($planes) > 8) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.pvgis'), 400, 'invalid_yield');
        }
        $bounds = Lynx_Pv_Tool_Schema::bounds_from(Lynx_Pv_Tool_Content::assumptions());
        $demo = Lynx_Pv_Tool_Demo::enabled();
        $deadline = microtime(true) + self::BUDGET_SECONDS;
        $results = array();
        foreach ($planes as $plane) {
            if (!is_array($plane)) {
                return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.pvgis'), 400, 'invalid_yield');
            }
            $normalised = Lynx_Pv_Tool_Schema::normalise_plane($plane, $bounds);
            if (empty($normalised['ok'])) {
                return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.pvgis'), 400, 'invalid_yield');
            }
            $query = $normalised['query'];
            $requested_peak = (float) $query['peakpower'];
            $query['peakpower'] = 1;
            $material = Lynx_Pv_Tool_Schema::yield_cache_material($query);
            $key = Lynx_Pv_Tool_Cache::key(Lynx_Pv_Tool_Cache::YLD, $material);
            $cached = Lynx_Pv_Tool_Cache::get($key);
            if (is_array($cached) && isset($cached['eY']) && empty($cached['sample'])) {
                $results[] = Lynx_Pv_Tool_Schema::scale_pvgis($cached, $requested_peak);
                continue;
            }
            // A plane that is not cached costs a call to PVGIS. Each call is counted against the
            // visitor, and a request stops asking once its time is up, so one visitor cannot hold
            // the site's PHP workers. Planes already answered are cached, so asking again carries on.
            $parsed = null;
            $blocked = microtime(true) >= $deadline;
            if (!$blocked) {
                $upstream = Lynx_Pv_Tool_Rest::limit('pvgis');
                $blocked = $upstream instanceof WP_REST_Response;
            }
            if (!$blocked) {
                $fetched = self::fetch(Lynx_Pv_Tool_Schema::pvgis_url($query), $deadline);
                if (!empty($fetched['ok'])) {
                    $parsed = $fetched['data'];
                }
            }
            $chosen = Lynx_Pv_Tool_Demo::after_fetch($demo, $parsed);
            if ($chosen === null) {
                return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.pvgis'), 502, 'pvgis_unavailable');
            }
            if (empty($chosen['sample'])) {
                $chosen['request'] = $query;
                Lynx_Pv_Tool_Cache::set($key, $chosen, Lynx_Pv_Tool_Cache::TTL);
            }
            $results[] = Lynx_Pv_Tool_Schema::scale_pvgis($chosen, $requested_peak);
        }
        return new WP_REST_Response(array('planes' => $results), 200);
    }

    /**
     * @param float $deadline Unix time after which a busy PVGIS is not tried again. 0 for none.
     * @return array<string, mixed>
     */
    public static function fetch($url, $deadline = 0.0) {
        $attempt = 0;
        while ($attempt < 3) {
            $attempt++;
            // Never wait on PVGIS past the end of the request's time budget.
            $timeout = 15;
            if ($deadline > 0) {
                $timeout = (int) max(1, min(15, ceil($deadline - microtime(true))));
            }
            $response = wp_remote_get(
                $url,
                array(
                    'timeout' => $timeout,
                    'redirection' => 2,
                    'sslverify' => true,
                    'user-agent' => 'LynxPvTool/' . LYNX_PV_TOOL_VERSION . ' (Lynx Sustainable Solutions; WordPress)',
                )
            );
            if (is_wp_error($response)) {
                return array('ok' => false, 'error' => 'unavailable');
            }
            $code = (int) wp_remote_retrieve_response_code($response);
            if ($code === 200) {
                $json = json_decode((string) wp_remote_retrieve_body($response), true);
                $parsed = Lynx_Pv_Tool_Schema::parse_pvgis($json);
                if ($parsed === null) {
                    return array('ok' => false, 'error' => 'invalid');
                }
                return array('ok' => true, 'data' => $parsed);
            }
            $time_left = $deadline <= 0 || (microtime(true) + $attempt) < $deadline;
            if (($code === 429 || $code === 529) && $attempt < 3 && $time_left) {
                sleep($attempt);
                continue;
            }
            return array('ok' => false, 'error' => 'unavailable', 'status' => $code);
        }
        return array('ok' => false, 'error' => 'unavailable');
    }
}
