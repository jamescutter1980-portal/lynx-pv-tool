<?php
/**
 * Demo mode. Off on a real install. When it is on, a failed lookup uses bundled
 * sample data and the page says so. The sample is never cached as a live answer.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Demo {
    /**
     * @param array<string, mixed>|null $settings
     */
    public static function enabled($settings = null) {
        if (!is_array($settings)) {
            $settings = class_exists('Lynx_Pv_Tool_Options') ? Lynx_Pv_Tool_Options::get() : array();
        }
        return !empty($settings['demo_mode']);
    }

    /**
     * A live lookup wins. The sample is used only when demo mode is on and the lookup did not.
     *
     * @param mixed $parsed
     * @return array<string, mixed>|null
     */
    public static function after_lookup($demo_enabled, $parsed, $entered_postcode) {
        if (is_array($parsed) && isset($parsed['lat'], $parsed['lon'])) {
            $parsed['sample'] = false;
            return $parsed;
        }
        if (!$demo_enabled) {
            return null;
        }
        return self::sample_location($entered_postcode);
    }

    /**
     * @param mixed $parsed
     * @return array<string, mixed>|null
     */
    public static function after_fetch($demo_enabled, $parsed) {
        if (is_array($parsed) && isset($parsed['eY']) && is_numeric($parsed['eY'])) {
            $parsed['sample'] = false;
            return $parsed;
        }
        if (!$demo_enabled) {
            return null;
        }
        return self::sample_yield();
    }

    /**
     * @return array<string, mixed>
     */
    public static function sample_location($entered_postcode) {
        $file = self::read_json('demo-location.json');
        $entered = trim((string) $entered_postcode);
        return array(
            'lat' => isset($file['lat']) ? (float) $file['lat'] : 0.0,
            'lon' => isset($file['lon']) ? (float) $file['lon'] : 0.0,
            'country' => (string) ($file['country'] ?? ''),
            'adminDistrict' => (string) ($file['adminDistrict'] ?? ''),
            'postcode' => $entered !== '' ? $entered : (string) ($file['samplePostcode'] ?? ''),
            'sample' => true,
            'note' => (string) ($file['note'] ?? ''),
        );
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function sample_yield() {
        $raw = self::read_json('demo-pvgis-warrington.json');
        if ($raw === array() || !class_exists('Lynx_Pv_Tool_Schema')) {
            return null;
        }
        $parsed = Lynx_Pv_Tool_Schema::parse_pvgis($raw);
        if ($parsed === null) {
            return null;
        }
        $parsed['sample'] = true;
        return $parsed;
    }

    /**
     * @return array<string, mixed>
     */
    private static function read_json($name) {
        $path = LYNX_PV_TOOL_DIR . 'config/' . $name;
        if (!is_readable($path)) {
            return array();
        }
        $decoded = json_decode((string) file_get_contents($path), true);
        return is_array($decoded) ? $decoded : array();
    }
}
