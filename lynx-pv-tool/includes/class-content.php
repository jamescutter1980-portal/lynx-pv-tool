<?php
/**
 * Shipped copy and assumptions. Live assumption overrides win.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Content {
    /**
     * @return array<string, mixed>
     */
    public static function copy() {
        return self::read_json(LYNX_PV_TOOL_DIR . 'copy/en-GB.json');
    }

    /**
     * @param array<string, scalar> $vars
     */
    public static function text($path, $vars = array()) {
        $node = self::copy();
        foreach (explode('.', (string) $path) as $key) {
            if (!is_array($node) || !array_key_exists($key, $node)) {
                return '';
            }
            $node = $node[$key];
        }
        if (!is_string($node)) {
            return '';
        }
        foreach ($vars as $key => $value) {
            $node = str_replace('{' . $key . '}', (string) $value, $node);
        }
        return $node;
    }

    /**
     * @return array<string, mixed>
     */
    public static function assumptions() {
        $shipped = self::read_json(LYNX_PV_TOOL_DIR . 'config/assumptions.json');
        $overrides = function_exists('get_option') ? get_option('lynx_pv_tool_assumption_overrides', array()) : array();
        if (!is_array($overrides)) {
            $overrides = array();
        }
        return self::merge($shipped, $overrides);
    }

    /**
     * @param array<string, mixed> $shipped
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function merge($shipped, $overrides) {
        $assumptions = isset($shipped['assumptions']) && is_array($shipped['assumptions']) ? $shipped['assumptions'] : array();
        foreach ($overrides as $key => $entry) {
            if (!isset($assumptions[$key]) || !is_array($entry)) {
                continue;
            }
            $merged = array_merge($assumptions[$key], $entry);
            if (($merged['status'] ?? '') === 'confirmed' && empty($merged['approvedBy'])) {
                $merged['status'] = 'tbc';
            }
            $assumptions[$key] = $merged;
        }
        $shipped['assumptions'] = $assumptions;
        return $shipped;
    }

    /**
     * @param array<string, mixed> $file
     */
    public static function number($file, $key) {
        $entry = $file['assumptions'][$key] ?? null;
        if (!is_array($entry) || !isset($entry['value']) || $entry['value'] === null || $entry['value'] === '') {
            return null;
        }
        if (!is_numeric($entry['value'])) {
            return null;
        }
        return (float) $entry['value'];
    }

    /**
     * @param array<string, mixed> $file
     */
    public static function string_value($file, $key) {
        $entry = $file['assumptions'][$key] ?? null;
        if (!is_array($entry) || !isset($entry['value']) || $entry['value'] === null) {
            return null;
        }
        $value = trim((string) $entry['value']);
        return $value === '' ? null : $value;
    }

    public static function hash($text) {
        return hash('sha256', (string) $text);
    }

    /**
     * @return array<string, string>
     */
    public static function wording_hashes() {
        return array(
            'privacy' => self::hash(self::text('privacy.sentence')),
            'marketing' => self::hash(self::text('marketing.label')),
            'nzc' => self::hash(self::text('nzc.checkbox')),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private static function read_json($path) {
        if (!is_readable($path)) {
            return array();
        }
        $decoded = json_decode((string) file_get_contents($path), true);
        return is_array($decoded) ? $decoded : array();
    }
}
