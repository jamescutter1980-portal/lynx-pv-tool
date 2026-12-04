<?php
/**
 * Route registration, nonce checks and no-store headers.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Rest {
    public static function register() {
        add_action('rest_api_init', array(self::class, 'routes'));
        add_filter('rest_post_dispatch', array(self::class, 'no_store'), 10, 3);
    }

    public static function routes() {
        register_rest_route(
            'lynx-pv-tool/v1',
            '/nonce',
            array(
                'methods' => 'GET',
                'callback' => array(self::class, 'nonce'),
                'permission_callback' => '__return_true',
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/geocode',
            array(
                'methods' => 'GET',
                'callback' => array('Lynx_Pv_Tool_Geocode', 'handle'),
                'permission_callback' => array(self::class, 'public_permission'),
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/yield',
            array(
                'methods' => 'POST',
                'callback' => array('Lynx_Pv_Tool_Yield', 'handle'),
                'permission_callback' => array(self::class, 'public_permission'),
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/lead',
            array(
                'methods' => 'POST',
                'callback' => array('Lynx_Pv_Tool_Lead', 'handle'),
                'permission_callback' => array(self::class, 'public_permission'),
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/config',
            array(
                'methods' => 'GET',
                'callback' => array('Lynx_Pv_Tool_Public_Config', 'handle'),
                'permission_callback' => array(self::class, 'public_permission'),
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/cache/purge',
            array(
                'methods' => 'POST',
                'callback' => array(self::class, 'purge'),
                'permission_callback' => array(self::class, 'manage_permission'),
            )
        );
    }

    /**
     * @return true|WP_Error
     */
    public static function public_permission($request) {
        $nonce = $request->get_header('X-WP-Nonce');
        if (!is_string($nonce) || $nonce === '') {
            $nonce = (string) $request->get_param('_wpnonce');
        }
        $valid = wp_verify_nonce($nonce, 'wp_rest');
        if (!$valid) {
            return new WP_Error('lynx_pv_tool_forbidden', Lynx_Pv_Tool_Content::text('api.forbidden'), array('status' => 403));
        }
        return true;
    }

    /**
     * @return true|WP_Error
     */
    public static function manage_permission() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            return new WP_Error('lynx_pv_tool_forbidden', __('You do not have permission to manage this tool.', 'lynx-pv-tool'), array('status' => 403));
        }
        return true;
    }

    /**
     * @return WP_REST_Response
     */
    public static function nonce() {
        $limit = Lynx_Pv_Tool_Rate_Limiter::hit('nonce');
        if (!$limit['allowed']) {
            $response = new WP_REST_Response(
                array('error' => 'rate_limited', 'message' => Lynx_Pv_Tool_Content::text('api.rateLimited')),
                429
            );
            $response->header('Retry-After', (string) $limit['retry_after']);
            return $response;
        }
        $response = new WP_REST_Response(
            array(
                'nonce' => wp_create_nonce('wp_rest'),
                'nonceHeader' => 'X-WP-Nonce',
            ),
            200
        );
        $response->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        return $response;
    }

    /**
     * @return WP_REST_Response
     */
    public static function purge() {
        Lynx_Pv_Tool_Cache::purge_yield();
        return new WP_REST_Response(array('ok' => true), 200);
    }

    /**
     * @param WP_REST_Response|WP_HTTP_Response|mixed $result
     * @return mixed
     */
    public static function no_store($result, $server, $request) {
        if ($result instanceof WP_REST_Response && strpos($request->get_route(), '/lynx-pv-tool/') === 0) {
            $result->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        }
        return $result;
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function error($message, $status, $code = 'lynx_pv_tool_error', $retry_after = 0) {
        $response = new WP_REST_Response(
            array(
                'error' => $code,
                'message' => $message,
            ),
            $status
        );
        if ($retry_after > 0) {
            $response->header('Retry-After', (string) $retry_after);
        }
        return $response;
    }

    /**
     * @return array{allowed: bool, retry_after: int}|WP_REST_Response
     */
    public static function limit($bucket) {
        $limit = Lynx_Pv_Tool_Rate_Limiter::hit($bucket);
        if (!$limit['allowed']) {
            return self::error(Lynx_Pv_Tool_Content::text('api.rateLimited'), 429, 'rate_limited', $limit['retry_after']);
        }
        return $limit;
    }
}
