<?php
/**
 * Shortcode [lynx_pv_tool].
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Shortcode {
    /** @var int */
    private static $count = 0;

    public static function register() {
        add_shortcode('lynx_pv_tool', array(self::class, 'render'));
    }

    /**
     * @param array<string, string>|string $atts
     */
    public static function render($atts) {
        $atts = shortcode_atts(
            array(
                'hero' => 'false',
                'title' => '',
            ),
            is_array($atts) ? $atts : array(),
            'lynx_pv_tool'
        );
        if (Lynx_Pv_Tool_Plugin::is_builder()) {
            return '<div class="lss-pvf-builder-placeholder" style="background:#3C3C3B;color:#fff;padding:24px;border-radius:20px"><p style="color:#52D11E;margin:0">'
                . esc_html(Lynx_Pv_Tool_Content::text('brandName'))
                . '</p><p style="font-size:1.4rem;margin:8px 0 0">'
                . esc_html(Lynx_Pv_Tool_Content::text('toolName'))
                . '</p><p>'
                . esc_html(Lynx_Pv_Tool_Content::text('builderPlaceholder'))
                . '</p></div>';
        }
        self::$count++;
        if (self::$count > 1) {
            return '<p class="lss-pvf-duplicate">' . esc_html(Lynx_Pv_Tool_Content::text('secondInstance')) . '</p>';
        }
        if (!Lynx_Pv_Tool_Plugin::https_ok()) {
            return '<p class="lss-pvf-https">' . esc_html(Lynx_Pv_Tool_Content::text('httpsRequired')) . '</p>';
        }
        $settings = Lynx_Pv_Tool_Options::get();
        $href = '/contact/';
        if (!empty($settings['public_email'])) {
            $href = 'mailto:' . $settings['public_email'];
        } elseif (!empty($settings['contact_path'])) {
            $href = (string) $settings['contact_path'];
        }
        $hero = ($atts['hero'] === 'true' || $atts['hero'] === '1') ? 'true' : 'false';
        $title = trim(wp_strip_all_tags((string) $atts['title']));
        $title = str_replace(array('[', ']', '"'), '', $title);
        $config_url = rest_url('lynx-pv-tool/v1/config');
        $html = '<!-- lynx-pv-tool ' . esc_html(LYNX_PV_TOOL_VERSION) . ' -->';
        $html .= '<div id="lss-pvf-root" class="lss-pvf-root" style="min-height:32rem"';
        $html .= ' data-config-url="' . esc_url($config_url) . '"';
        $html .= ' data-version="' . esc_attr(LYNX_PV_TOOL_VERSION) . '"';
        $html .= ' data-hero="' . esc_attr($hero) . '"';
        $html .= ' data-title="' . esc_attr($title) . '"';
        $html .= '>';
        $html .= '<p class="lss-pvf-noscript">';
        $html .= esc_html(Lynx_Pv_Tool_Content::text('noscript.before'));
        $html .= '<a href="' . esc_url($href) . '">' . esc_html(Lynx_Pv_Tool_Content::text('noscript.link')) . '</a>';
        $html .= esc_html(Lynx_Pv_Tool_Content::text('noscript.after'));
        $html .= '</p></div>';
        return $html;
    }
}
