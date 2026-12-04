<?php
/**
 * CRM hand-off. Email is the MVP path. HubSpot and solarVis stay unavailable until a CRM is chosen.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

interface Lynx_Pv_Tool_Crm_Adapter {
    /**
     * @param array<string, mixed> $lead
     * @return array{ok: bool, externalId: string|null, error?: string}
     */
    public function send($lead);
}

class Lynx_Pv_Tool_Hubspot_Stub implements Lynx_Pv_Tool_Crm_Adapter {
    public function send($lead) {
        return array(
            'ok' => false,
            'externalId' => null,
            'error' => 'not_configured',
        );
    }
}

class Lynx_Pv_Tool_Solarvis_Stub implements Lynx_Pv_Tool_Crm_Adapter {
    public function send($lead) {
        return array(
            'ok' => false,
            'externalId' => null,
            'error' => 'not_configured',
        );
    }
}
