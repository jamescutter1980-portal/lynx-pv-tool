<?php
/**
 * Plugin settings. Contact fields start empty.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Options {
    /** The lead table keeps the privacy notice version in a 64-character column. */
    const NOTICE_VERSION_MAX = 64;

    /** Tick boxes: stored as 0 or 1. */
    const FLAGS = array(
        'delete_data_on_uninstall',
        'show_payback',
        'show_carbon',
        'pdf_requires_lead',
        'output_jsonld',
        'include_agricultural',
        'demo_mode',
    );

    /**
     * @return array<string, mixed>
     */
    public static function defaults() {
        return array(
            'tool_title' => '',
            'consultation_url' => '',
            'privacy_notice_url' => 'https://lynxsustainablesolutions.co.uk/privacy/',
            'privacy_notice_version' => '',
            'terms_of_use_url' => '',
            'notify_emails' => '',
            'public_email' => '',
            'public_phone' => '',
            'from_name' => 'Lynx Sustainable Solutions',
            'contact_path' => '/contact/',
            'retention_days' => 'indefinite',
            'turnstile_site_key' => '',
            'delete_data_on_uninstall' => 0,
            'show_payback' => 0,
            'show_carbon' => 1,
            'pdf_requires_lead' => 1,
            'output_jsonld' => 0,
            'include_agricultural' => 1,
            'demo_mode' => 0,
            'crm_mode' => 'email',
            'webhook_url' => '',
            'map_style_url' => '',
            'tile_warn_basemap' => '',
            'tile_warn_imagery' => '',
            'logo_descriptor' => 'title-case',
            'trust_proxy_header' => '',
        ) + Lynx_Pv_Tool_Economics::setting_defaults();
    }

    /**
     * @return array<string, mixed>
     */
    public static function get() {
        $stored = get_option('lynx_pv_tool_settings', array());
        if (!is_array($stored)) {
            $stored = array();
        }
        return array_merge(self::defaults(), $stored);
    }

    /**
     * The settings screen has one form per tab, and a form posts only its own
     * tab's fields. A setting the form did not post keeps its stored value, so
     * saving one tab cannot reset another. A tab's tick boxes always post (a
     * hidden 0 sits before each one), so an unticked box is still read as off.
     *
     * @param mixed $input
     * @return array<string, mixed>
     */
    public static function sanitize($input) {
        $defaults = self::defaults();
        $input = is_array($input) ? $input : array();
        $clean = array_intersect_key(self::get(), $defaults);
        $posted = static function ($key) use ($input) {
            return array_key_exists($key, $input);
        };

        if ($posted('tool_title')) {
            $clean['tool_title'] = sanitize_text_field($input['tool_title']);
        }
        if ($posted('consultation_url')) {
            $clean['consultation_url'] = esc_url_raw($input['consultation_url']);
        }
        if ($posted('privacy_notice_url')) {
            $privacy = esc_url_raw($input['privacy_notice_url']);
            $clean['privacy_notice_url'] = $privacy !== '' ? $privacy : $defaults['privacy_notice_url'];
        }
        if ($posted('terms_of_use_url')) {
            $clean['terms_of_use_url'] = self::external_url($input['terms_of_use_url']);
        }
        if ($posted('privacy_notice_version')) {
            // Stored with every lead in a 64-character column: a longer value would fail each insert.
            $clean['privacy_notice_version'] = self::clip(sanitize_text_field($input['privacy_notice_version']), self::NOTICE_VERSION_MAX);
        }
        if ($posted('notify_emails')) {
            $clean['notify_emails'] = self::email_list($input['notify_emails']);
        }
        if ($posted('public_email')) {
            $clean['public_email'] = sanitize_email($input['public_email']);
        }
        if ($posted('public_phone')) {
            $clean['public_phone'] = self::phone($input['public_phone']);
        }
        if ($posted('from_name')) {
            $from = sanitize_text_field($input['from_name']);
            $clean['from_name'] = $from !== '' ? $from : $defaults['from_name'];
        }
        if ($posted('contact_path')) {
            $path = sanitize_text_field($input['contact_path']);
            $clean['contact_path'] = (strpos($path, '/') === 0) ? $path : $defaults['contact_path'];
        }
        if ($posted('retention_days')) {
            $clean['retention_days'] = self::retention($input['retention_days']);
        }
        foreach (self::FLAGS as $flag) {
            if ($posted($flag)) {
                $clean[$flag] = empty($input[$flag]) ? 0 : 1;
            }
        }
        if ($posted('crm_mode')) {
            $mode = sanitize_key($input['crm_mode']);
            $clean['crm_mode'] = in_array($mode, array('email', 'webhook'), true) ? $mode : 'email';
        }
        if ($posted('webhook_url')) {
            $url = trim((string) $input['webhook_url']);
            if ($url === '') {
                $clean['webhook_url'] = '';
            } elseif (class_exists('Lynx_Pv_Tool_Webhook') && Lynx_Pv_Tool_Webhook::acceptable_url($url)) {
                $clean['webhook_url'] = function_exists('esc_url_raw') ? esc_url_raw($url) : $url;
            } else {
                $clean['webhook_url'] = '';
            }
        }
        if ($posted('trust_proxy_header')) {
            $header = strtolower(trim((string) $input['trust_proxy_header']));
            $clean['trust_proxy_header'] = in_array($header, array('cf-connecting-ip', 'x-forwarded-for'), true) ? $header : '';
        }
        if ($posted('map_style_url')) {
            $clean['map_style_url'] = esc_url_raw($input['map_style_url']);
        }
        foreach (array('tile_warn_basemap', 'tile_warn_imagery') as $warn_key) {
            if ($posted($warn_key)) {
                $clean[$warn_key] = Lynx_Pv_Tool_Tiles::warn_level($input[$warn_key]) > 0
                    ? (string) Lynx_Pv_Tool_Tiles::warn_level($input[$warn_key])
                    : '';
            }
        }
        if ($posted('logo_descriptor')) {
            $descriptor = sanitize_key($input['logo_descriptor']);
            $clean['logo_descriptor'] = $descriptor === 'lowercase' ? 'lowercase' : 'title-case';
        }
        if ($posted('turnstile_site_key')) {
            $clean['turnstile_site_key'] = sanitize_text_field($input['turnstile_site_key']);
        }
        $clean = array_merge($clean, Lynx_Pv_Tool_Economics::sanitize($input));

        self::maybe_store_webhook_secret();
        self::maybe_store_turnstile_secret();
        return $clean;
    }

    /**
     * @param mixed $text
     */
    private static function clip($text, $max) {
        $text = (string) $text;
        if (function_exists('mb_substr')) {
            return mb_substr($text, 0, $max);
        }
        return substr($text, 0, $max);
    }

    /**
     * A public https URL, or blank. An empty field stays empty so the link can be hidden.
     *
     * @param mixed $value
     */
    public static function external_url($value) {
        $text = trim((string) $value);
        if ($text === '') {
            return '';
        }
        if (function_exists('esc_url_raw')) {
            $url = esc_url_raw($text);
            return is_string($url) ? $url : '';
        }
        if (!preg_match('#^https://#i', $text)) {
            return '';
        }
        return $text;
    }

    public static function webhook_secret_is_set() {
        $secret = get_option('lynx_pv_tool_webhook_secret', '');
        return is_string($secret) && $secret !== '';
    }

    /**
     * @param mixed $value
     */
    public static function email_list($value) {
        $parts = preg_split('/[\s,;]+/', (string) $value);
        if (!is_array($parts)) {
            return '';
        }
        $emails = array();
        foreach ($parts as $part) {
            $email = sanitize_email($part);
            if ($email !== '' && is_email($email)) {
                $emails[] = $email;
            }
        }
        return implode(', ', array_unique($emails));
    }

    /**
     * @param mixed $value
     */
    public static function phone($value) {
        $phone = trim(sanitize_text_field((string) $value));
        if ($phone === '') {
            return '';
        }
        if (!preg_match('/^[+\d][\d\s()\-]*$/', $phone)) {
            return '';
        }
        return $phone;
    }

    /**
     * @param mixed $value
     */
    public static function retention($value) {
        $text = trim((string) $value);
        if ($text === '' || strtolower($text) === 'indefinite') {
            return 'indefinite';
        }
        if (!preg_match('/^\d+$/', $text)) {
            return '';
        }
        $days = (int) $text;
        if ($days < 1) {
            return '';
        }
        return (string) $days;
    }

    private static function maybe_store_webhook_secret() {
        if (!isset($_POST['lynx_pv_tool_webhook_secret_new'])) {
            return;
        }
        $secret = sanitize_text_field(wp_unslash($_POST['lynx_pv_tool_webhook_secret_new']));
        if ($secret !== '') {
            update_option('lynx_pv_tool_webhook_secret', $secret, false);
        }
    }

    public static function turnstile_secret_is_set() {
        $secret = get_option('lynx_pv_tool_turnstile_secret', '');
        return is_string($secret) && $secret !== '';
    }

    private static function maybe_store_turnstile_secret() {
        if (!isset($_POST['lynx_pv_tool_turnstile_secret_new'])) {
            return;
        }
        $secret = sanitize_text_field(wp_unslash($_POST['lynx_pv_tool_turnstile_secret_new']));
        if ($secret !== '') {
            update_option('lynx_pv_tool_turnstile_secret', $secret, false);
        }
    }
}
