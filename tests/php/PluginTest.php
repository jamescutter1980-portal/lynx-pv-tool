<?php

use PHPUnit\Framework\TestCase;

class PluginTest extends TestCase {
    protected function tearDown(): void {
        putenv('LYNX_PV_TOOL_LEAD_KEY');
    }

    public function test_encryption_round_trip_and_missing_key(): void {
        $this->assertNull(Lynx_Pv_Tool_Encryption::key_bytes());
        $this->assertNull(Lynx_Pv_Tool_Encryption::encrypt('lead'));
        $key = base64_encode(random_bytes(SODIUM_CRYPTO_SECRETBOX_KEYBYTES));
        putenv('LYNX_PV_TOOL_LEAD_KEY=' . $key);
        $sealed = Lynx_Pv_Tool_Encryption::encrypt('{"email":"ada@example.com"}');
        $this->assertIsArray($sealed);
        $this->assertStringNotContainsString('ada@example.com', $sealed['ciphertext']);
        $this->assertSame('{"email":"ada@example.com"}', Lynx_Pv_Tool_Encryption::decrypt($sealed['ciphertext'], $sealed['nonce']));
        putenv('LYNX_PV_TOOL_LEAD_KEY=' . base64_encode(random_bytes(SODIUM_CRYPTO_SECRETBOX_KEYBYTES)));
        $this->assertNull(Lynx_Pv_Tool_Encryption::decrypt($sealed['ciphertext'], $sealed['nonce']));
    }

    public function test_rate_limiter_blocks_and_resets(): void {
        $first = Lynx_Pv_Tool_Rate_Limiter::decide(0, 0, 1000, 2, 60);
        $this->assertTrue($first['allowed']);
        $second = Lynx_Pv_Tool_Rate_Limiter::decide($first['count'], $first['window_start'], 1010, 2, 60);
        $this->assertTrue($second['allowed']);
        $third = Lynx_Pv_Tool_Rate_Limiter::decide($second['count'], $second['window_start'], 1020, 2, 60);
        $this->assertFalse($third['allowed']);
        $this->assertGreaterThan(0, $third['retry_after']);
        $reset = Lynx_Pv_Tool_Rate_Limiter::decide($third['count'], $third['window_start'], 1100, 2, 60);
        $this->assertTrue($reset['allowed']);
        $this->assertSame(1, $reset['count']);
    }

    public function test_postcode_and_pvgis_contract(): void {
        $this->assertSame('WA11RW', Lynx_Pv_Tool_Schema::normalise_postcode(' wa1 1rw '));
        $this->assertTrue(Lynx_Pv_Tool_Schema::is_postcode('WA1 1RW'));
        $this->assertFalse(Lynx_Pv_Tool_Schema::is_postcode('12345'));
        $url = Lynx_Pv_Tool_Schema::postcodes_url('WA11RW');
        $this->assertStringStartsWith('https://api.postcodes.io/postcodes/', $url);
        $fixture = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/core/test/fixtures/postcodes-wa11rw.json'), true);
        if (!is_array($fixture)) {
            $fixture = array(
                'status' => 200,
                'result' => array(
                    'postcode' => 'WA1 1RW',
                    'latitude' => 53.379958,
                    'longitude' => -2.598249,
                    'country' => 'England',
                    'admin_district' => 'Warrington',
                ),
            );
        }
        $parsed = Lynx_Pv_Tool_Schema::parse_postcodes($fixture);
        $this->assertNotNull($parsed);
        $this->assertSame('England', $parsed['country']);
        $this->assertEqualsWithDelta(53.379958, $parsed['lat'], 0.000001);

        $pvgis = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/core/test/fixtures/pvgis-warrington-1kwp.json'), true);
        $yield = Lynx_Pv_Tool_Schema::parse_pvgis($pvgis);
        $this->assertNotNull($yield);
        $this->assertEqualsWithDelta(937.49, $yield['eY'], 937.49 * 0.005);
        $this->assertSame('PVGIS-SARAH3', $yield['radiationDb']);
        $this->assertNull(Lynx_Pv_Tool_Schema::parse_pvgis(array('error' => true)));

        $query = array(
            'lat' => 53.39,
            'lon' => -2.59,
            'peakpower' => 1,
            'loss' => 14,
            'angle' => 35,
            'aspect' => 0,
            'mountingplace' => 'free',
            'pvtechchoice' => 'crystSi',
            'usehorizon' => 1,
        );
        $remote = Lynx_Pv_Tool_Schema::pvgis_url($query);
        $this->assertStringStartsWith('https://re.jrc.ec.europa.eu/api/v5_3/PVcalc', $remote);
        $this->assertStringNotContainsString('lynxsustainablesolutions', $remote);
        $other = $query;
        $other['peakpower'] = 50;
        $this->assertNotSame(
            Lynx_Pv_Tool_Schema::yield_cache_material($query),
            Lynx_Pv_Tool_Schema::yield_cache_material($other)
        );
        $no_horizon = $query;
        $no_horizon['usehorizon'] = 0;
        $this->assertNotSame(
            Lynx_Pv_Tool_Schema::yield_cache_material($query),
            Lynx_Pv_Tool_Schema::yield_cache_material($no_horizon)
        );
    }

    public function test_export_cells_cannot_start_a_formula(): void {
        // A spreadsheet runs a cell that begins with = + - or @ as a formula.
        $this->assertSame(
            "'=HYPERLINK(\"https://example.test\",\"Open\")",
            Lynx_Pv_Tool_Schema::csv_cell('=HYPERLINK("https://example.test","Open")')
        );
        $this->assertSame("'+44 7700 900123", Lynx_Pv_Tool_Schema::csv_cell('+44 7700 900123'));
        $this->assertSame("'-1+1", Lynx_Pv_Tool_Schema::csv_cell('-1+1'));
        $this->assertSame("'@SUM(A1)", Lynx_Pv_Tool_Schema::csv_cell('@SUM(A1)'));
        $this->assertSame("' =1+1", Lynx_Pv_Tool_Schema::csv_cell(' =1+1'));
        $this->assertSame("'\t=1+1", Lynx_Pv_Tool_Schema::csv_cell("\t=1+1"));
        // Ordinary text and plain numbers are left as they are.
        $this->assertSame('Example Warehousing', Lynx_Pv_Tool_Schema::csv_cell('Example Warehousing'));
        $this->assertSame('ada@example.com', Lynx_Pv_Tool_Schema::csv_cell('ada@example.com'));
        $this->assertSame('-12.5', Lynx_Pv_Tool_Schema::csv_cell('-12.5'));
        $this->assertSame('270', Lynx_Pv_Tool_Schema::csv_cell(270));
        $this->assertSame('', Lynx_Pv_Tool_Schema::csv_cell(null));
        $this->assertSame('', Lynx_Pv_Tool_Schema::csv_cell(array('=1+1')));
    }

    public function test_lead_validation_and_subject(): void {
        $hashes = Lynx_Pv_Tool_Content::wording_hashes();
        $assumptions = Lynx_Pv_Tool_Content::assumptions();
        $bounds = Lynx_Pv_Tool_Schema::bounds_from($assumptions);
        $now = time();
        $input = $this->lead($hashes, ($now - 30) * 1000);
        $ok = Lynx_Pv_Tool_Schema::validate_lead($input, $now, $bounds, $hashes, true);
        $this->assertTrue($ok['ok']);
        $this->assertFalse($ok['flags']['marketing']);
        $this->assertFalse($ok['flags']['nzc']);

        $fast = $this->lead($hashes, $now * 1000);
        $too_fast = Lynx_Pv_Tool_Schema::validate_lead($fast, $now, $bounds, $hashes, true);
        $this->assertContains('timing', $too_fast['errors']);

        $bot = $this->lead($hashes, ($now - 30) * 1000);
        $bot['honeypot'] = 'https://spam.example';
        $blocked = Lynx_Pv_Tool_Schema::validate_lead($bot, $now, $bounds, $hashes, true);
        $this->assertContains('honeypot', $blocked['errors']);

        $referral = $this->lead($hashes, ($now - 30) * 1000);
        $referral['nzcReferralOptIn'] = true;
        $referral['ppaOrBillingNeeded'] = false;
        $stored = Lynx_Pv_Tool_Schema::validate_lead($referral, $now, $bounds, $hashes, true);
        $this->assertFalse($stored['flags']['nzc']);

        $subject = Lynx_Pv_Tool_Schema::notification_subject('LPV123');
        $this->assertStringContainsString('LPV123', $subject);
        $this->assertStringNotContainsString('ada@example.com', $subject);
        $this->assertStringNotContainsString('Ada', $subject);
    }

    public function test_public_config_has_no_secrets_and_uninstall_keeps_leads(): void {
        $settings = Lynx_Pv_Tool_Options::defaults();
        $settings['notify_emails'] = 'secret-inbox@example.com';
        $settings['webhook_url'] = 'https://crm.example/hook';
        $settings['public_email'] = '';
        $settings['public_phone'] = '';
        $config = Lynx_Pv_Tool_Public_Config::build(
            $settings,
            Lynx_Pv_Tool_Content::assumptions(),
            Lynx_Pv_Tool_Content::copy(),
            array(
                'restUrl' => 'https://example.test/wp-json/lynx-pv-tool/v1/',
                'nonce' => 'nonce',
                'markTbc' => false,
                'mapStyleUrl' => '',
                'wordingHashes' => array(),
                'fonts' => array(),
            )
        );
        $encoded = (string) json_encode($config);
        $this->assertStringNotContainsString('secret-inbox@example.com', $encoded);
        $this->assertStringNotContainsString('crm.example', $encoded);
        $this->assertStringNotContainsString('LYNX_PV_TOOL_LEAD_KEY', $encoded);
        $this->assertFalse($config['flags']['showPayback']);
        $this->assertFalse($config['flags']['showCarbon']);
        $this->assertTrue($config['flags']['pdfRequiresLead']);
        $this->assertArrayNotHasKey('residentialMode', $config['flags']);
        $this->assertSame(array(), $config['contact']);
        $this->assertFalse($config['economics']['example']);
        $this->assertNull($config['economics']['importPence']);
        $this->assertNull($config['economics']['exportPence']);
        $this->assertNull($config['economics']['kwpPerM2']);
        $this->assertNull($config['economics']['omPerKwp']);
        $this->assertNull($config['economics']['carbonKgPerKwh']);
        $this->assertSame(0.5, $config['economics']['degradationPercent']);
        $this->assertSame(25.0, $config['economics']['years']);
        $this->assertNull($config['economics']['bands'][0]['lowPerKwp']);
        $this->assertSame(array('lynx_pv_tool_cache'), Lynx_Pv_Tool_Plugin::tables_to_drop(false));
        $this->assertContains('lynx_pv_tool_leads', Lynx_Pv_Tool_Plugin::tables_to_drop(true));
        $this->assertFalse(Lynx_Pv_Tool_Plugin::https_decision(false, 'production', 'lynxsustainablesolutions.co.uk'));
        $this->assertTrue(Lynx_Pv_Tool_Plugin::https_decision(false, 'local', 'localhost'));
        $this->assertTrue(Lynx_Pv_Tool_Plugin::https_decision(true, 'production', 'lynxsustainablesolutions.co.uk'));
    }

    public function test_confirmed_override_without_approver_stays_unconfirmed(): void {
        $shipped = Lynx_Pv_Tool_Content::assumptions();
        $merged = Lynx_Pv_Tool_Content::merge(
            $shipped,
            array(
                'module.wattPeak' => array(
                    'value' => 450,
                    'status' => 'confirmed',
                    'approvedBy' => '',
                ),
                'not.a.real.key' => array('value' => 1, 'status' => 'confirmed', 'approvedBy' => 'Pat'),
            )
        );
        $this->assertSame('tbc', $merged['assumptions']['module.wattPeak']['status']);
        $this->assertArrayNotHasKey('not.a.real.key', $merged['assumptions']);
        $signature = Lynx_Pv_Tool_Webhook::signature('{"ref":"LPV1"}', 'secret');
        $this->assertSame('sha256=' . hash_hmac('sha256', '{"ref":"LPV1"}', 'secret'), $signature);
    }

    /**
     * @param array<string, string> $hashes
     * @return array<string, mixed>
     */
    private function lead($hashes, $rendered) {
        return array(
            'honeypot' => '',
            'formRenderedAt' => $rendered,
            'contact' => array(
                'name' => 'Ada Example',
                'organisation' => 'Example Warehousing',
                'role' => 'owner',
                'email' => 'ada@example.com',
                'phone' => '',
            ),
            'interests' => array('design'),
            'timescale' => '',
            'message' => '',
            'marketingOptIn' => false,
            'nzcReferralOptIn' => false,
            'ppaOrBillingNeeded' => false,
            'wording' => $hashes,
            'site' => array(
                'name' => 'North shed',
                'postcode' => 'WA1 1RW',
                'lat' => 53.379958,
                'lon' => -2.598249,
                'country' => 'England',
                'siteType' => 'warehouse',
            ),
        );
    }
}
