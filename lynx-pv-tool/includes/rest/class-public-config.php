<?php
/**
 * Public configuration. No secrets, inboxes, or webhook URLs.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Public_Config {
    /**
     * @param array<string, mixed> $settings
     * @param array<string, mixed> $assumptions
     * @param array<string, mixed> $copy
     * @param array<string, mixed> $context
     * @return array<string, mixed>
     */
    public static function build($settings, $assumptions, $copy, $context) {
        $contact = array();
        if (!empty($settings['public_email'])) {
            $contact['email'] = (string) $settings['public_email'];
        }
        if (!empty($settings['public_phone'])) {
            $contact['phone'] = (string) $settings['public_phone'];
        }
        $title = trim((string) ($settings['tool_title'] ?? ''));
        if ($title === '') {
            $title = (string) ($copy['toolName'] ?? '');
        }
        return array(
            'restUrl' => (string) ($context['restUrl'] ?? ''),
            'nonce' => (string) ($context['nonce'] ?? ''),
            'nonceHeader' => 'X-WP-Nonce',
            'pluginVersion' => LYNX_PV_TOOL_VERSION,
            'assumptionsVersion' => (string) ($assumptions['version'] ?? ''),
            'copyVersion' => (string) ($copy['version'] ?? ''),
            'privacyNoticeUrl' => (string) ($settings['privacy_notice_url'] ?? ''),
            'privacyNoticeVersion' => (string) ($settings['privacy_notice_version'] ?? ''),
            'termsOfUseUrl' => trim((string) ($settings['terms_of_use_url'] ?? '')),
            'consultationUrl' => (string) ($settings['consultation_url'] ?? ''),
            'contactPath' => (string) ($settings['contact_path'] ?? '/contact/'),
            'toolTitle' => $title,
            'flags' => array(
                'showPayback' => !empty($settings['show_payback']),
                'showCarbon' => !empty($settings['show_carbon']),
                'pdfRequiresLead' => !empty($settings['pdf_requires_lead']),
                'includeAgricultural' => !empty($settings['include_agricultural']),
                'markTbc' => !empty($context['markTbc']),
            ),
            'contact' => $contact,
            'mapStyleUrl' => (string) ($context['mapStyleUrl'] ?? ''),
            'wordingHashes' => is_array($context['wordingHashes'] ?? null) ? $context['wordingHashes'] : array(),
            'fonts' => is_array($context['fonts'] ?? null) ? $context['fonts'] : array(),
            'logos' => is_array($context['logos'] ?? null) ? $context['logos'] : array(),
            'assumptions' => $assumptions,
            'copy' => $copy,
            'economics' => Lynx_Pv_Tool_Economics::public_payload($settings),
            'routes' => is_array($context['routes'] ?? null) ? $context['routes'] : array(),
            'turnstileSiteKey' => trim((string) ($settings['turnstile_site_key'] ?? '')),
            'demoMode' => !empty($settings['demo_mode']),
            'tiles' => Lynx_Pv_Tool_Tiles::public_config(
                Lynx_Pv_Tool_Tiles::os_key(),
                Lynx_Pv_Tool_Tiles::esri_key(),
                time(),
                rtrim((string) ($context['restUrl'] ?? ''), '/') . '/tiles',
                Lynx_Pv_Tool_Tiles::secret()
            ),
        );
    }

    /**
     * Title-case lockups are the files James Cutter supplied. A lowercase
     * descriptor is not the default, and those files are not in this build,
     * so the title-case artwork is used either way until Matt confirms a change.
     *
     * @param array<string, mixed> $settings
     * @return array<string, string>
     */
    public static function logos($settings) {
        $requested = (($settings['logo_descriptor'] ?? 'title-case') === 'lowercase') ? 'lowercase' : 'title-case';
        $base = LYNX_PV_TOOL_URL . 'assets/logos/';
        return array(
            'style' => 'title-case',
            'requested' => $requested,
            'onLight' => $base . 'lss-logo-full-dark.png',
            'onDark' => $base . 'lss-logo-full-white.png',
            'mark' => $base . 'lss-logo-mark-dark.png',
            'alt' => 'Lynx Sustainable Solutions',
        );
    }

    public static function handle() {
        $limit = Lynx_Pv_Tool_Rest::limit('config');
        if ($limit instanceof WP_REST_Response) {
            return $limit;
        }
        return new WP_REST_Response(self::current(), 200);
    }

    /**
     * @return array<string, mixed>
     */
    public static function current() {
        $settings = Lynx_Pv_Tool_Options::get();
        $style = '';
        if (defined('LYNX_PV_TOOL_MAP_STYLE') && is_string(LYNX_PV_TOOL_MAP_STYLE)) {
            $style = LYNX_PV_TOOL_MAP_STYLE;
        } else {
            $style = (string) ($settings['map_style_url'] ?? '');
        }
        $env = function_exists('wp_get_environment_type') ? wp_get_environment_type() : 'production';
        return self::build(
            $settings,
            Lynx_Pv_Tool_Content::assumptions(),
            Lynx_Pv_Tool_Content::copy(),
            array(
                'restUrl' => rest_url('lynx-pv-tool/v1/'),
                'nonce' => wp_create_nonce('wp_rest'),
                'markTbc' => in_array($env, array('local', 'development', 'staging'), true),
                'mapStyleUrl' => $style,
                'wordingHashes' => Lynx_Pv_Tool_Content::wording_hashes(),
                'fonts' => array(
                    'regular' => LYNX_PV_TOOL_URL . 'assets/fonts/comfortaa/comfortaa-400.ttf',
                    'semibold' => LYNX_PV_TOOL_URL . 'assets/fonts/comfortaa/comfortaa-600.ttf',
                    'bold' => LYNX_PV_TOOL_URL . 'assets/fonts/comfortaa/comfortaa-700.ttf',
                ),
                'logos' => self::logos($settings),
                'routes' => function_exists('rest_url') ? Lynx_Pv_Tool_Rest::endpoints() : array(),
            )
        );
    }
}
