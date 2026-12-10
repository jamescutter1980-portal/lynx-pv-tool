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
        add_filter('rest_authentication_errors', array(self::class, 'allow_nonce_refresh'), 100);
    }

    /**
     * @return array<string, string>
     */
    public static function endpoints() {
        return array(
            'config' => rest_url('lynx-pv-tool/v1/config'),
            'geocode' => rest_url('lynx-pv-tool/v1/geocode'),
            'yield' => rest_url('lynx-pv-tool/v1/yield'),
            'lead' => rest_url('lynx-pv-tool/v1/lead'),
            'nonce' => rest_url('lynx-pv-tool/v1/nonce'),
            'quote' => rest_url('lynx-pv-tool/v1/quote'),
            'formToken' => rest_url('lynx-pv-tool/v1/form-token'),
        );
    }

    /**
     * @param array<string, scalar> $query
     */
    public static function with_query($url, $query) {
        $url = (string) $url;
        if (!is_array($query) || $query === array()) {
            return $url;
        }
        $pairs = array();
        foreach ($query as $key => $value) {
            $pairs[] = rawurlencode((string) $key) . '=' . rawurlencode((string) $value);
        }
        $extra = implode('&', $pairs);
        $hash = '';
        $hash_at = strpos($url, '#');
        if ($hash_at !== false) {
            $hash = substr($url, $hash_at);
            $url = substr($url, 0, $hash_at);
        }
        $joiner = strpos($url, '?') === false ? '?' : '&';
        return $url . $joiner . $extra . $hash;
    }

    public static function is_nonce_route($route) {
        $route = rtrim((string) $route, '/');
        return $route === '/lynx-pv-tool/v1/nonce';
    }

    /**
     * Logged-out visitors do not need a wp_rest nonce. Signed-in users do.
     *
     * @param bool $logged_in
     * @param bool $nonce_valid
     */
    public static function allows_public_request($logged_in, $nonce_valid) {
        if (!$logged_in) {
            return true;
        }
        return (bool) $nonce_valid;
    }

    /**
     * @param mixed $cookie_user_id
     */
    public static function user_for_nonce($cookie_user_id) {
        $id = (int) $cookie_user_id;
        return $id > 0 ? $id : 0;
    }

    /**
     * A stale nonce must not block the refresh route, or a signed-in user can never get a new one.
     *
     * @param mixed $result
     * @return mixed
     */
    public static function allow_nonce_refresh($result) {
        if (!($result instanceof WP_Error) || $result->get_error_code() !== 'rest_cookie_invalid_nonce') {
            return $result;
        }
        $route = '';
        if (isset($GLOBALS['wp']) && is_object($GLOBALS['wp']) && isset($GLOBALS['wp']->query_vars['rest_route'])) {
            $route = (string) $GLOBALS['wp']->query_vars['rest_route'];
        }
        $uri = isset($_SERVER['REQUEST_URI']) ? (string) $_SERVER['REQUEST_URI'] : '';
        if (self::is_nonce_route($route) || strpos($uri, 'lynx-pv-tool/v1/nonce') !== false) {
            return true;
        }
        return $result;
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
            '/quote',
            array(
                'methods' => 'POST',
                'callback' => array(self::class, 'quote'),
                'permission_callback' => array(self::class, 'public_permission'),
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/form-token',
            array(
                'methods' => 'GET',
                'callback' => array(self::class, 'form_token'),
                'permission_callback' => array(self::class, 'public_permission'),
            )
        );
        register_rest_route(
            'lynx-pv-tool/v1',
            '/tiles/(?P<layer>[a-z]+)/(?P<z>\d+)/(?P<x>\d+)/(?P<y>\d+)',
            array(
                'methods' => 'GET',
                'callback' => array('Lynx_Pv_Tool_Tiles', 'serve'),
                'permission_callback' => '__return_true',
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
        $logged_in = function_exists('is_user_logged_in') && is_user_logged_in();
        $valid = function_exists('wp_verify_nonce') && (bool) wp_verify_nonce($nonce, 'wp_rest');
        if (!self::allows_public_request($logged_in, $valid)) {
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
        $cookie_user = function_exists('wp_validate_auth_cookie') ? wp_validate_auth_cookie('', 'logged_in') : 0;
        $user_id = self::user_for_nonce($cookie_user);
        if ($user_id > 0 && function_exists('wp_set_current_user')) {
            wp_set_current_user($user_id);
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
    /**
     * @return WP_REST_Response
     */
    public static function quote($request) {
        $limit = self::limit('quote');
        if ($limit instanceof WP_REST_Response) {
            return $limit;
        }
        $body = $request->get_json_params();
        $result = Lynx_Pv_Tool_Quote::from_request(is_array($body) ? $body : array(), Lynx_Pv_Tool_Options::get());
        return new WP_REST_Response($result, 200);
    }

    /**
     * @return WP_REST_Response
     */
    public static function form_token() {
        $limit = self::limit('form_token');
        if ($limit instanceof WP_REST_Response) {
            return $limit;
        }
        $secret = Lynx_Pv_Tool_Schema::form_secret();
        if ($secret === '') {
            return self::error(Lynx_Pv_Tool_Content::text('api.leadUnavailable'), 503, 'form_token_unavailable');
        }
        return new WP_REST_Response(
            array(
                'token' => Lynx_Pv_Tool_Schema::form_token(time(), $secret),
            ),
            200
        );
    }

    public static function purge() {
        Lynx_Pv_Tool_Cache::purge_yield();
        return new WP_REST_Response(array('ok' => true), 200);
    }

    /**
     * @param WP_REST_Response|WP_HTTP_Response|mixed $result
     * @return mixed
     */
    public static function no_store($result, $server, $request) {
        $route = $request->get_route();
        if ($result instanceof WP_REST_Response && strpos($route, '/lynx-pv-tool/') === 0 && strpos($route, '/tiles/') !== 0 && strpos($route, '/lynx-pv-tool/v1/tiles/') === false) {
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
