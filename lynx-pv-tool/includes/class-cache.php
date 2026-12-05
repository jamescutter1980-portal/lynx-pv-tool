<?php
/**
 * Transients for geocode and PVGIS responses, with a table fallback for large bodies.
 * Failures are never stored.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Cache {
    const GEO = 'lynx_pv_tool_geo_';
    const YLD = 'lynx_pv_tool_yld_';
    const TABLE_THRESHOLD = 400000;
    const TTL = 2592000;
    /** Most PVGIS answers kept at once. At the cap they are dropped and the cache starts again. */
    const YIELD_MAX = 5000;

    public static function key($prefix, $material) {
        return $prefix . substr(hash('sha256', (string) $material), 0, 32);
    }

    public static function get($key) {
        $found = get_transient($key);
        if ($found !== false) {
            return $found;
        }
        return self::get_table($key);
    }

    /**
     * @param mixed $value
     */
    public static function set($key, $value, $ttl = self::TTL) {
        $encoded = wp_json_encode($value);
        if (!is_string($encoded)) {
            return;
        }
        self::make_room($key);
        if (strlen($encoded) > self::TABLE_THRESHOLD) {
            self::set_table($key, $encoded, (int) $ttl);
            return;
        }
        set_transient($key, $value, (int) $ttl);
    }

    /**
     * Stored PVGIS answers are capped, so a flood of different requests cannot
     * grow the options table without limit. At the cap they are all dropped and
     * the cache starts again: nothing is lost but a repeat call to PVGIS. With a
     * persistent object cache the answers are not in the options table, and the
     * object cache evicts for itself.
     */
    private static function make_room($key) {
        if (strpos((string) $key, self::YLD) !== 0) {
            return;
        }
        if (function_exists('wp_using_ext_object_cache') && wp_using_ext_object_cache()) {
            return;
        }
        if (self::yield_count() >= self::YIELD_MAX) {
            self::purge_yield();
        }
    }

    public static function yield_count() {
        global $wpdb;
        $like = $wpdb->esc_like('_transient_' . self::YLD) . '%';
        return (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$wpdb->options} WHERE option_name LIKE %s", $like));
    }

    public static function purge_yield() {
        global $wpdb;
        $like = $wpdb->esc_like('_transient_' . self::YLD) . '%';
        $like_timeout = $wpdb->esc_like('_transient_timeout_' . self::YLD) . '%';
        $wpdb->query($wpdb->prepare("DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s", $like, $like_timeout));
        $table = $wpdb->prefix . 'lynx_pv_tool_cache';
        $wpdb->query("DELETE FROM {$table} WHERE cache_key LIKE 'lynx_pv_tool_yld_%'");
    }

    /**
     * @return mixed
     */
    private static function get_table($key) {
        global $wpdb;
        $table = $wpdb->prefix . 'lynx_pv_tool_cache';
        $exists = $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $table));
        if ($exists !== $table) {
            return null;
        }
        $row = $wpdb->get_row($wpdb->prepare("SELECT body, expires_at FROM {$table} WHERE cache_key = %s", $key), ARRAY_A);
        if (!is_array($row)) {
            return null;
        }
        if (strtotime((string) $row['expires_at']) < time()) {
            $wpdb->delete($table, array('cache_key' => $key));
            return null;
        }
        $decoded = json_decode((string) $row['body'], true);
        return $decoded;
    }

    private static function set_table($key, $encoded, $ttl) {
        global $wpdb;
        $table = $wpdb->prefix . 'lynx_pv_tool_cache';
        $expires = gmdate('Y-m-d H:i:s', time() + $ttl);
        $wpdb->replace(
            $table,
            array(
                'cache_key' => $key,
                'body' => $encoded,
                'expires_at' => $expires,
            ),
            array('%s', '%s', '%s')
        );
    }
}
