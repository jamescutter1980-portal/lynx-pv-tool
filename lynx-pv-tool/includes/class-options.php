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
    /**
     * @return array<string, mixed>
     */
    public static function defaults() {
        return array(
            'tool_title' => '',
            'consultation_url' => '',
            'privacy_notice_url' => 'https://lynxsustainablesolutions.co.uk/privacy/',
            'privacy_notice_version' => '',
            'notify_emails' => '',
            'public_email' => '',
            'public_phone' => '',
            'from_name' => 'Lynx Sustainable Solutions',
            'contact_path' => '/contact/',
            'retention_days' => '',
            'delete_data_on_uninstall' => 0,
            'show_payback' => 0,
            'show_carbon' => 0,
            'pdf_requires_lead' => 1,
            'output_jsonld' => 0,
            'include_agricultural' => 1,
            'crm_mode' => 'email',
            'webhook_url' => '',
            'map_style_url' => '',
            'logo_descriptor' => 'title-case',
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
     * @param mixed $input
     * @return array<string, mixed>
     */
    public static function sanitize($input) {
        $defaults = self::defaults();
        $input = is_array($input) ? $input : array();
        $clean = $defaults;

        $clean['tool_title'] = sanitize_text_field($input['tool_title'] ?? '');
        $clean['consultation_url'] = esc_url_raw($input['consultation_url'] ?? '');
        $privacy = esc_url_raw($input['privacy_notice_url'] ?? '');
        $clean['privacy_notice_url'] = $privacy !== '' ? $privacy : $defaults['privacy_notice_url'];
        $clean['privacy_notice_version'] = sanitize_text_field($input['privacy_notice_version'] ?? '');
        $clean['notify_emails'] = self::email_list($input['notify_emails'] ?? '');
        $clean['public_email'] = sanitize_email($input['public_email'] ?? '');
        $clean['public_phone'] = self::phone($input['public_phone'] ?? '');
        $from = sanitize_text_field($input['from_name'] ?? '');
        $clean['from_name'] = $from !== '' ? $from : $defaults['from_name'];
        $path = sanitize_text_field($input['contact_path'] ?? '');
        $clean['contact_path'] = (strpos($path, '/') === 0) ? $path : $defaults['contact_path'];
        $clean['retention_days'] = self::retention($input['retention_days'] ?? '');
        $clean['delete_data_on_uninstall'] = empty($input['delete_data_on_uninstall']) ? 0 : 1;
        $clean['show_payback'] = empty($input['show_payback']) ? 0 : 1;
        $clean['show_carbon'] = empty($input['show_carbon']) ? 0 : 1;
        $clean['pdf_requires_lead'] = empty($input['pdf_requires_lead']) ? 0 : 1;
        $clean['output_jsonld'] = empty($input['output_jsonld']) ? 0 : 1;
        $clean['include_agricultural'] = empty($input['include_agricultural']) ? 0 : 1;
        $mode = sanitize_key($input['crm_mode'] ?? 'email');
        $clean['crm_mode'] = in_array($mode, array('email', 'webhook'), true) ? $mode : 'email';
        $clean['webhook_url'] = esc_url_raw($input['webhook_url'] ?? '');
        $clean['map_style_url'] = esc_url_raw($input['map_style_url'] ?? '');
        $descriptor = sanitize_key($input['logo_descriptor'] ?? 'title-case');
        $clean['logo_descriptor'] = $descriptor === 'lowercase' ? 'lowercase' : 'title-case';
        $clean = array_merge($clean, Lynx_Pv_Tool_Economics::sanitize($input));

        self::maybe_store_webhook_secret();
        return $clean;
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
        if ($text === '') {
            return '';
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
}
