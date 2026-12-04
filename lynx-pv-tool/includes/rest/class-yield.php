<?php
/**
 * PVGIS 5.3 proxy. A failed call is never cached and never replaced with another figure.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Yield {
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
            $material = Lynx_Pv_Tool_Schema::yield_cache_material($query);
            $key = Lynx_Pv_Tool_Cache::key(Lynx_Pv_Tool_Cache::YLD, $material);
            $cached = Lynx_Pv_Tool_Cache::get($key);
            if (is_array($cached) && isset($cached['eY'])) {
                $results[] = $cached;
                continue;
            }
            $fetched = self::fetch(Lynx_Pv_Tool_Schema::pvgis_url($query));
            if (empty($fetched['ok'])) {
                return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.pvgis'), 502, 'pvgis_unavailable');
            }
            $payload = $fetched['data'];
            $payload['request'] = $query;
            Lynx_Pv_Tool_Cache::set($key, $payload, Lynx_Pv_Tool_Cache::TTL);
            $results[] = $payload;
        }
        return new WP_REST_Response(array('planes' => $results), 200);
    }

    /**
     * @return array<string, mixed>
     */
    public static function fetch($url) {
        $attempt = 0;
        while ($attempt < 3) {
            $attempt++;
            $response = wp_remote_get(
                $url,
                array(
                    'timeout' => 15,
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
            if (($code === 429 || $code === 529) && $attempt < 3) {
                sleep($attempt);
                continue;
            }
            return array('ok' => false, 'error' => 'unavailable', 'status' => $code);
        }
        return array('ok' => false, 'error' => 'unavailable');
    }
}
