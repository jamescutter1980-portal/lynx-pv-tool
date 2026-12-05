<?php
/**
 * Short-lived counters. The transient stores a hash of the IP, not the IP itself.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Rate_Limiter {
    /**
     * @return array{allowed: bool, count: int, window_start: int, retry_after: int}
     */
    public static function decide($count, $window_start, $now, $limit, $window) {
        $count = (int) $count;
        $window_start = (int) $window_start;
        $now = (int) $now;
        $limit = (int) $limit;
        $window = (int) $window;
        if ($window_start <= 0 || ($now - $window_start) >= $window) {
            return array(
                'allowed' => true,
                'count' => 1,
                'window_start' => $now,
                'retry_after' => 0,
            );
        }
        if ($count >= $limit) {
            return array(
                'allowed' => false,
                'count' => $count,
                'window_start' => $window_start,
                'retry_after' => max(1, $window - ($now - $window_start)),
            );
        }
        return array(
            'allowed' => true,
            'count' => $count + 1,
            'window_start' => $window_start,
            'retry_after' => 0,
        );
    }

    public static function hash_ip($ip) {
        $salt = defined('AUTH_SALT') ? AUTH_SALT : 'lynx-pv-tool';
        return hash_hmac('sha256', (string) $ip, $salt);
    }

    /**
     * @return array{allowed: bool, retry_after: int}
     */
    public static function hit($bucket) {
        $limits = array(
            'geocode' => array(30, 60),
            'yield' => array(20, 60),
            // Calls that reach PVGIS (a plane that is not cached), counted one by one.
            'pvgis' => array(40, 60),
            'lead' => array(5, 3600),
            'config' => array(60, 60),
            'nonce' => array(60, 60),
        );
        if (!isset($limits[$bucket])) {
            return array('allowed' => false, 'retry_after' => 60);
        }
        list($limit, $window) = $limits[$bucket];
        $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '';
        $ip = (string) apply_filters('lynx_pv_tool_client_ip', $ip);
        $key = 'lynx_pv_tool_rl_' . $bucket . '_' . substr(self::hash_ip($ip), 0, 32);
        $state = get_transient($key);
        $count = is_array($state) ? (int) ($state['count'] ?? 0) : 0;
        $start = is_array($state) ? (int) ($state['window_start'] ?? 0) : 0;
        $decision = self::decide($count, $start, time(), $limit, $window);
        set_transient(
            $key,
            array(
                'count' => $decision['count'],
                'window_start' => $decision['window_start'],
            ),
            min($window, DAY_IN_SECONDS)
        );
        return array(
            'allowed' => $decision['allowed'],
            'retry_after' => $decision['retry_after'],
        );
    }
}
