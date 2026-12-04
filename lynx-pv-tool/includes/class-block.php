<?php
/**
 * Gutenberg block lynx-pv-tool/tool. It saves the shortcode.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Block {
    public static function register() {
        add_action('init', array(self::class, 'register_block'));
    }

    public static function register_block() {
        wp_register_script(
            'lynx-pv-tool-block-editor',
            LYNX_PV_TOOL_URL . 'assets/block.js',
            array('wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-i18n'),
            LYNX_PV_TOOL_VERSION,
            true
        );
        wp_add_inline_script(
            'lynx-pv-tool-block-editor',
            'window.LynxPvToolBlockCopy = ' . wp_json_encode(
                array(
                    'name' => Lynx_Pv_Tool_Content::text('toolName'),
                    'eyebrow' => Lynx_Pv_Tool_Content::text('brandName'),
                    'preview' => Lynx_Pv_Tool_Content::text('block.preview'),
                    'heroLabel' => Lynx_Pv_Tool_Content::text('block.heroLabel'),
                    'titleLabel' => Lynx_Pv_Tool_Content::text('block.titleLabel'),
                    'panelTitle' => Lynx_Pv_Tool_Content::text('block.panelTitle'),
                    'logo' => Lynx_Pv_Tool_Public_Config::logos(Lynx_Pv_Tool_Options::get())['onDark'],
                    'logoAlt' => 'Lynx Sustainable Solutions',
                )
            ) . ';',
            'before'
        );
        register_block_type(LYNX_PV_TOOL_DIR . 'assets');
    }
}
