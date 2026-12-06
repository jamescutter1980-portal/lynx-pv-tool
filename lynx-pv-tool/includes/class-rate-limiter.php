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
     * Forwarded headers are ignored unless the setting names that proxy.
     * Off by default, so a visitor cannot pick their own address.
     *
     * @param array<string, mixed> $server
     */
    public static function trusted_header($trust) {
        $trust = strtolower(trim((string) $trust));
        if ($trust === 'cf-connecting-ip') {
            return 'HTTP_CF_CONNECTING_IP';
        }
        if ($trust === 'x-forwarded-for') {
            return 'HTTP_X_FORWARDED_FOR';
        }
        return '';
    }

    public static function first_ip($value) {
        foreach (explode(',', (string) $value) as $part) {
            $part = trim($part);
            if ($part !== '' && filter_var($part, FILTER_VALIDATE_IP)) {
                return $part;
            }
        }
        return '';
    }

    /**
     * @param array<string, mixed> $server
     */
    public static function client_address($server, $trust) {
        $remote = isset($server['REMOTE_ADDR']) ? trim((string) $server['REMOTE_ADDR']) : '';
        $header = self::trusted_header($trust);
        if ($header === '' || !isset($server[$header])) {
            return $remote;
        }
        $forwarded = self::first_ip($server[$header]);
        return $forwarded !== '' ? $forwarded : $remote;
    }

    /**
     * Add the hit first, then decide. Callers share one store, so two hits cannot both read the old count.
     *
     * @param array<string, array{count: int, window_start: int}> $store
     * @return array{allowed: bool, count: int, window_start: int, retry_after: int}
     */
    public static function add_then_check(&$store, $key, $now, $limit, $window) {
        $row = isset($store[$key]) && is_array($store[$key]) ? $store[$key] : array('count' => 0, 'window_start' => 0);
        $count = (int) ($row['count'] ?? 0);
        $start = (int) ($row['window_start'] ?? 0);
        $now = (int) $now;
        $window = (int) $window;
        if ($start <= 0 || ($now - $start) >= $window) {
            $count = 1;
            $start = $now;
        } else {
            $count += 1;
        }
        $store[$key] = array(
            'count' => $count,
            'window_start' => $start,
        );
        $allowed = $count <= (int) $limit;
        return array(
            'allowed' => $allowed,
            'count' => $count,
            'window_start' => $start,
            'retry_after' => $allowed ? 0 : max(1, $window - ($now - $start)),
        );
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
            'quote' => array(30, 60),
            'form_token' => array(30, 60),
        );
        if (!isset($limits[$bucket])) {
            return array('allowed' => false, 'retry_after' => 60);
        }
        list($limit, $window) = $limits[$bucket];
        $trust = '';
        if (class_exists('Lynx_Pv_Tool_Options') && function_exists('get_option')) {
            $settings = Lynx_Pv_Tool_Options::get();
            $trust = (string) ($settings['trust_proxy_header'] ?? '');
        }
        $ip = self::client_address($_SERVER, $trust);
        if (function_exists('apply_filters')) {
            $ip = (string) apply_filters('lynx_pv_tool_client_ip', $ip);
        }
        $key = substr(self::hash_ip($bucket . '|' . $ip), 0, 40);
        global $wpdb;
        if (isset($wpdb) && is_object($wpdb) && method_exists($wpdb, 'query')) {
            $count = self::atomic_add($wpdb, $wpdb->prefix . 'lynx_pv_tool_rate', $key, time(), $window);
            $allowed = $count <= (int) $limit;
            $retry = $allowed ? 0 : $window;
            return array(
                'allowed' => $allowed,
                'retry_after' => $retry,
            );
        }
        $decision = self::add_then_check(self::$memory, $key, time(), $limit, $window);
        return array(
            'allowed' => $decision['allowed'],
            'retry_after' => $decision['retry_after'],
        );
    }

    /** @var array<string, array{count: int, window_start: int}> */
    private static $memory = array();

    /**
     * One SQL statement increments the row. The new count is read afterwards.
     * A lost insert is retried, so two requests cannot both keep the old count.
     *
     * @param object $wpdb
     */
    public static function atomic_add($wpdb, $table, $key, $now, $window) {
        $now = (int) $now;
        $window = (int) $window;
        $key = (string) $key;
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $reset = $wpdb->query(
                $wpdb->prepare(
                    "UPDATE {$table} SET hit_count = 1, window_start = %d WHERE bucket_key = %s AND (%d - window_start) >= %d",
                    $now,
                    $key,
                    $now,
                    $window
                )
            );
            if ((int) $reset > 0) {
                return 1;
            }
            $updated = $wpdb->query(
                $wpdb->prepare(
                    "UPDATE {$table} SET hit_count = hit_count + 1 WHERE bucket_key = %s AND (%d - window_start) < %d",
                    $key,
                    $now,
                    $window
                )
            );
            if ((int) $updated > 0) {
                $count = $wpdb->get_var($wpdb->prepare("SELECT hit_count FROM {$table} WHERE bucket_key = %s", $key));
                return max(1, (int) $count);
            }
            $inserted = $wpdb->query(
                $wpdb->prepare(
                    "INSERT IGNORE INTO {$table} (bucket_key, hit_count, window_start) VALUES (%s, 1, %d)",
                    $key,
                    $now
                )
            );
            if ((int) $inserted > 0) {
                return 1;
            }
        }
        return PHP_INT_MAX;
    }
}
