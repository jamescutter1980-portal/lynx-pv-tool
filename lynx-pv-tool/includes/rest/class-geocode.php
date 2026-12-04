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
        $limit = Lynx_Pv_Tool_Rest::limit('geocode');
        if ($limit instanceof WP_REST_Response) {
            return $limit;
        }
        $postcode = Lynx_Pv_Tool_Schema::normalise_postcode((string) $request->get_param('postcode'));
        if (!Lynx_Pv_Tool_Schema::is_postcode($postcode)) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 400, 'invalid_postcode');
        }
        $key = Lynx_Pv_Tool_Cache::key(Lynx_Pv_Tool_Cache::GEO, $postcode);
        $cached = Lynx_Pv_Tool_Cache::get($key);
        if (is_array($cached)) {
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
        if (is_wp_error($response)) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 502, 'geocode_unavailable');
        }
        $code = (int) wp_remote_retrieve_response_code($response);
        $body = json_decode((string) wp_remote_retrieve_body($response), true);
        if ($code !== 200 || !is_array($body)) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 404, 'geocode_not_found');
        }
        $parsed = Lynx_Pv_Tool_Schema::parse_postcodes($body);
        if ($parsed === null) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 404, 'geocode_not_found');
        }
        $bounds = Lynx_Pv_Tool_Schema::bounds_from(Lynx_Pv_Tool_Content::assumptions());
        if (!Lynx_Pv_Tool_Schema::in_uk($parsed['lat'], $parsed['lon'], $bounds)) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.geocode'), 422, 'outside_uk');
        }
        Lynx_Pv_Tool_Cache::set($key, $parsed, Lynx_Pv_Tool_Cache::TTL);
        return new WP_REST_Response($parsed, 200);
    }
}
