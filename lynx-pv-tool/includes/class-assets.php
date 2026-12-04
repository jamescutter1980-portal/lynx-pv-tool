<?php
/**
 * Front-end assets, only on pages that contain the tool.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Assets {
    public static function register() {
        add_action('wp_enqueue_scripts', array(self::class, 'enqueue'));
        add_filter('script_loader_tag', array(self::class, 'module_tag'), 10, 2);
    }

    public static function enqueue() {
        if (!Lynx_Pv_Tool_Plugin::should_enqueue()) {
            return;
        }
        if (!Lynx_Pv_Tool_Plugin::https_ok()) {
            return;
        }
        $css = LYNX_PV_TOOL_DIR . 'assets/dist/lynx-pv-tool.css';
        $js = LYNX_PV_TOOL_DIR . 'assets/dist/lynx-pv-tool.js';
        if (is_readable($css)) {
            wp_enqueue_style('lynx-pv-tool', LYNX_PV_TOOL_URL . 'assets/dist/lynx-pv-tool.css', array(), LYNX_PV_TOOL_VERSION);
        }
        if (!is_readable($js)) {
            return;
        }
        wp_enqueue_script('lynx-pv-tool', LYNX_PV_TOOL_URL . 'assets/dist/lynx-pv-tool.js', array(), LYNX_PV_TOOL_VERSION, true);
        wp_add_inline_script('lynx-pv-tool', 'window.LynxPvTool = ' . wp_json_encode(Lynx_Pv_Tool_Public_Config::current()) . ';', 'before');
    }

    public static function module_tag($tag, $handle) {
        if ($handle !== 'lynx-pv-tool' || strpos($tag, 'type="module"') !== false) {
            return $tag;
        }
        return str_replace('<script ', '<script type="module" ', $tag);
    }
}
