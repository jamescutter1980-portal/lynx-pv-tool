<?php
/**
 * Internal notification. The subject carries the reference only.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Email_Notify {
    /**
     * @param array<string, mixed> $lead
     * @param array<string, mixed> $settings
     * @return array{ok: bool}
     */
    public static function send($lead, $settings) {
        $to = Lynx_Pv_Tool_Options::email_list($settings['notify_emails'] ?? '');
        if ($to === '') {
            return array('ok' => false);
        }
        $ref = (string) ($lead['ref'] ?? '');
        $subject = Lynx_Pv_Tool_Schema::notification_subject($ref);
        $site = is_array($lead['site'] ?? null) ? $lead['site'] : array();
        $contact = is_array($lead['contact'] ?? null) ? $lead['contact'] : array();
        $design = is_array($lead['design'] ?? null) ? $lead['design'] : array();
        $kwp = $design['kwpTotal'] ?? '';
        $admin = admin_url('admin.php?page=lynx-pv-tool-leads&lead=' . rawurlencode($ref));
        $lines = array(
            Lynx_Pv_Tool_Content::text('email.intro'),
            Lynx_Pv_Tool_Content::text('email.ref', array('ref' => $ref)),
            Lynx_Pv_Tool_Content::text('email.organisation', array('organisation' => (string) ($contact['organisation'] ?? ''))),
            Lynx_Pv_Tool_Content::text(
                'email.site',
                array(
                    'postcode' => (string) ($site['postcode'] ?? ''),
                    'country' => (string) ($site['country'] ?? ''),
                    'siteType' => (string) ($site['siteType'] ?? ''),
                )
            ),
            Lynx_Pv_Tool_Content::text('email.size', array('kwp' => (string) $kwp)),
            empty($lead['nzcReferralOptIn']) ? Lynx_Pv_Tool_Content::text('email.nzcNo') : Lynx_Pv_Tool_Content::text('email.nzcYes'),
            empty($lead['marketingOptIn']) ? Lynx_Pv_Tool_Content::text('email.marketingNo') : Lynx_Pv_Tool_Content::text('email.marketingYes'),
            Lynx_Pv_Tool_Content::text('email.admin', array('url' => $admin)),
        );
        $from = (string) ($settings['from_name'] ?? 'Lynx Sustainable Solutions');
        $filter = static function () use ($from) {
            return $from;
        };
        add_filter('wp_mail_from_name', $filter);
        $sent = wp_mail($to, $subject, implode("\n", $lines), array('Content-Type: text/plain; charset=UTF-8'));
        remove_filter('wp_mail_from_name', $filter);
        return array('ok' => (bool) $sent);
    }
}
