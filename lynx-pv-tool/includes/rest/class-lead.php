<?php
/**
 * Lead submission. Refuses to store plaintext when the encryption key is missing.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Lead {
    /**
     * @return WP_REST_Response
     */
    public static function handle($request) {
        if (!Lynx_Pv_Tool_Plugin::https_ok()) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadUnavailable'), 403, 'https_required');
        }
        $limit = Lynx_Pv_Tool_Rest::limit('lead');
        if ($limit instanceof WP_REST_Response) {
            return $limit;
        }
        if (Lynx_Pv_Tool_Encryption::key_bytes() === null) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadUnavailable'), 503, 'lead_unavailable');
        }
        $body = $request->get_json_params();
        if (!is_array($body)) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadInvalid'), 400, 'invalid_lead');
        }
        $encoded = wp_json_encode($body);
        if (!is_string($encoded) || strlen($encoded) > 100000) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadInvalid'), 400, 'invalid_lead');
        }
        $settings = Lynx_Pv_Tool_Options::get();
        $validated = Lynx_Pv_Tool_Schema::validate_lead(
            $body,
            time(),
            Lynx_Pv_Tool_Schema::bounds_from(Lynx_Pv_Tool_Content::assumptions()),
            Lynx_Pv_Tool_Content::wording_hashes(),
            !empty($settings['include_agricultural']),
            Lynx_Pv_Tool_Schema::form_secret()
        );
        if (empty($validated['ok'])) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadInvalid'), 400, 'invalid_lead');
        }
        $site_key = (string) ($settings['turnstile_site_key'] ?? '');
        $turnstile_secret = (string) get_option('lynx_pv_tool_turnstile_secret', '');
        if (Lynx_Pv_Tool_Turnstile::required($site_key, $turnstile_secret)) {
            $ip = class_exists('Lynx_Pv_Tool_Rate_Limiter') ? Lynx_Pv_Tool_Rate_Limiter::client_address($_SERVER, (string) ($settings['trust_proxy_header'] ?? '')) : '';
            $checked = Lynx_Pv_Tool_Turnstile::verify($turnstile_secret, (string) ($body['turnstileToken'] ?? ''), $ip);
            if (empty($checked['ok'])) {
                return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadInvalid'), 400, 'invalid_lead');
            }
        }
        $payload = $validated['payload'];
        $hashes = Lynx_Pv_Tool_Content::wording_hashes();
        $payload['consents']['recordedAt'] = gmdate('c');
        $payload['consents']['privacyNoticeVersion'] = (string) $settings['privacy_notice_version'];
        $payload['consents']['privacyNoticeUrl'] = (string) $settings['privacy_notice_url'];
        $wording_hash = Lynx_Pv_Tool_Content::hash($hashes['privacy'] . $hashes['marketing'] . $hashes['nzc']);
        $stored = Lynx_Pv_Tool_Leads_Store::insert(
            $payload,
            !empty($validated['flags']['marketing']),
            !empty($validated['flags']['nzc']),
            $wording_hash,
            (string) $settings['privacy_notice_version']
        );
        if (empty($stored['ok'])) {
            return Lynx_Pv_Tool_Rest::error(Lynx_Pv_Tool_Content::text('api.leadUnavailable'), 503, 'lead_unavailable');
        }
        $ref = (string) $stored['ref'];
        $payload['ref'] = $ref;
        $mail = Lynx_Pv_Tool_Email_Notify::send($payload, $settings);
        $webhook = array('ok' => false, 'skipped' => true);
        if (($settings['crm_mode'] ?? '') === 'webhook') {
            $webhook = Lynx_Pv_Tool_Webhook::dispatch($payload);
        }
        return new WP_REST_Response(
            array(
                'ok' => true,
                'ref' => $ref,
                'notification' => !empty($mail['ok']) ? 'sent' : 'not_sent',
                'nzcTransmitted' => false,
                'webhook' => !empty($webhook['ok']),
            ),
            201
        );
    }
}
