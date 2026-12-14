<?php
/**
 * postcodes.io proxy. The postcode is not stored with a name.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Geocode {
    /**
     * @return WP_REST_Response
     */
    public static function handle($request) {
        $postcode = Lynx_Pv_Tool_Schema::normalise_postcode((string) $request->get_param('postcode'));
        if (!Lynx_Pv_Tool_Schema::is_postcode($postcode)) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 400, 'invalid_postcode');
        }
        $demo = Lynx_Pv_Tool_Demo::enabled();
        $limit = Lynx_Pv_Tool_Rest::limit('geocode');
        if ($limit instanceof WP_REST_Response) {
            $sample = Lynx_Pv_Tool_Demo::after_lookup($demo, null, $postcode);
            if ($sample === null) {
                return $limit;
            }
            return new WP_REST_Response($sample, 200);
        }
        $key = Lynx_Pv_Tool_Cache::key(Lynx_Pv_Tool_Cache::GEO, $postcode);
        $cached = Lynx_Pv_Tool_Cache::get($key);
        if (is_array($cached) && empty($cached['sample'])) {
            return new WP_REST_Response($cached, 200);
        }
        $url = Lynx_Pv_Tool_Schema::postcodes_url($postcode);
        $response = wp_remote_get(
            $url,
            array(
                'timeout' => 15,
                'redirection' => 2,
                'sslverify' => true,
                'user-agent' => 'LynxPvTool/' . LYNX_PV_TOOL_VERSION . ' (Lynx Sustainable Solutions; WordPress)',
            )
        );
        $parsed = null;
        $outside = false;
        if (!is_wp_error($response)) {
            $code = (int) wp_remote_retrieve_response_code($response);
            $body = json_decode((string) wp_remote_retrieve_body($response), true);
            if ($code === 200 && is_array($body)) {
                $parsed = Lynx_Pv_Tool_Schema::parse_postcodes($body);
            }
        }
        if (is_array($parsed)) {
            $bounds = Lynx_Pv_Tool_Schema::bounds_from(Lynx_Pv_Tool_Content::assumptions());
            if (!Lynx_Pv_Tool_Schema::in_uk($parsed['lat'], $parsed['lon'], $bounds)) {
                $outside = true;
                $parsed = null;
            }
        }
        $chosen = Lynx_Pv_Tool_Demo::after_lookup($demo, $parsed, $postcode);
        if ($chosen === null) {
            if ($outside) {
                return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 422, 'outside_uk');
            }
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 502, 'geocode_unavailable');
        }
        if (empty($chosen['sample'])) {
            Lynx_Pv_Tool_Cache::set($key, $chosen, Lynx_Pv_Tool_Cache::TTL);
        }
        return new WP_REST_Response($chosen, 200);
    }
}
