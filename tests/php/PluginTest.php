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
        $scaled = Lynx_Pv_Tool_Schema::scale_pvgis($yield, 10);
        $this->assertEqualsWithDelta($yield['eY'] * 10, $scaled['eY'], 0.0001);
        $this->assertEqualsWithDelta($yield['monthly'][0] * 10, $scaled['monthly'][0], 0.0001);
        $this->assertEqualsWithDelta($yield['eY'], Lynx_Pv_Tool_Schema::scale_pvgis($yield, 1)['eY'], 0.0001);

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
        $secret = 'test-form-secret';
        $input = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 30, $secret));
        $ok = Lynx_Pv_Tool_Schema::validate_lead($input, $now, $bounds, $hashes, true, $secret);
        $this->assertTrue($ok['ok']);
        $this->assertFalse($ok['flags']['marketing']);
        $this->assertFalse($ok['flags']['nzc']);

        $fast = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now, $secret));
        $too_fast = Lynx_Pv_Tool_Schema::validate_lead($fast, $now, $bounds, $hashes, true, $secret);
        $this->assertContains('timing', $too_fast['errors']);

        $stale = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 90000, $secret));
        $too_old = Lynx_Pv_Tool_Schema::validate_lead($stale, $now, $bounds, $hashes, true, $secret);
        $this->assertContains('timing', $too_old['errors']);

        $bot = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 30, $secret));
        $bot['honeypot'] = 'https://spam.example';
        $blocked = Lynx_Pv_Tool_Schema::validate_lead($bot, $now, $bounds, $hashes, true, $secret);
        $this->assertContains('honeypot', $blocked['errors']);

        $referral = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 30, $secret));
        $referral['nzcReferralOptIn'] = true;
        $referral['ppaOrBillingNeeded'] = false;
        $stored = Lynx_Pv_Tool_Schema::validate_lead($referral, $now, $bounds, $hashes, true, $secret);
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
        $this->assertTrue($config['flags']['showCarbon']);
        $this->assertSame(0.177, $config['economics']['carbonKgPerKwh']);
        $this->assertStringContainsString('DESNZ', $config['economics']['carbonSource']);
        $this->assertSame('', $config['turnstileSiteKey']);
        $this->assertFalse($config['demoMode']);
        $this->assertStringNotContainsString('turnstile-secret', $encoded);
        $this->assertTrue($config['flags']['pdfRequiresLead']);
        $this->assertArrayNotHasKey('residentialMode', $config['flags']);
        $this->assertSame(array(), $config['contact']);
        $this->assertFalse($config['economics']['example']);
        $this->assertEqualsWithDelta(28, $config['economics']['importPence'], 0.001);
        $this->assertEqualsWithDelta(9, $config['economics']['exportPence'], 0.001);
        $this->assertArrayNotHasKey('gridConnectionGbp', $config['economics']);
        $this->assertArrayNotHasKey('roofRates', $config['economics']);
        $this->assertEqualsWithDelta(0.25, $config['economics']['batteryExportShare'], 0.0001);
        $this->assertEqualsWithDelta(0.9, $config['economics']['batteryEfficiency'], 0.0001);
        $this->assertEqualsWithDelta(100, $config['economics']['batteryGbpPerKwh'], 0.001);
        $this->assertStringContainsString('formal Lynx proposal', $config['economics']['figuresNote']);
        $this->assertStringNotContainsString('1500', $encoded);
        $this->assertStringNotContainsString('800', $encoded);
        $this->assertEqualsWithDelta(0.235, $config['economics']['kwpPerM2'], 0.0001);
        $this->assertEqualsWithDelta(0.1, $config['economics']['exportShare'], 0.0001);
        $this->assertFalse($config['economics']['batteryEnabled']);
        $this->assertNull($config['economics']['omPerKwp']);
        $this->assertSame(0.177, $config['economics']['carbonKgPerKwh']);
        $this->assertSame(0.5, $config['economics']['degradationPercent']);
        $this->assertSame(25.0, $config['economics']['years']);
        $this->assertArrayNotHasKey('bands', $config['economics']);
        $this->assertStringNotContainsString('lowPerKwp', $encoded);
        $this->assertStringNotContainsString('highPerKwp', $encoded);
        $this->assertSame(array('lynx_pv_tool_cache', 'lynx_pv_tool_rate'), Lynx_Pv_Tool_Plugin::tables_to_drop(false));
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
        $this->assertFalse(Lynx_Pv_Tool_Webhook::acceptable_url('http://crm.example/hook'));
        $this->assertFalse(Lynx_Pv_Tool_Webhook::acceptable_url('https://user:secret@crm.example/hook'));
        $this->assertTrue(Lynx_Pv_Tool_Webhook::acceptable_url('https://crm.example/hook'));
        $body = Lynx_Pv_Tool_Webhook::body_with_timestamp(array('ref' => 'LPV1'), 1700000000);
        $this->assertStringContainsString('"timestamp":1700000000', $body);
        $this->assertSame('sha256=' . hash_hmac('sha256', $body, 'secret'), Lynx_Pv_Tool_Webhook::signature($body, 'secret'));
    }

    public function test_rate_limit_is_atomic_and_ignores_forwarded_headers_by_default(): void {
        $server = array(
            'REMOTE_ADDR' => '203.0.113.8',
            'HTTP_X_FORWARDED_FOR' => '198.51.100.4',
            'HTTP_CF_CONNECTING_IP' => '198.51.100.9',
        );
        $this->assertSame('203.0.113.8', Lynx_Pv_Tool_Rate_Limiter::client_address($server, ''));
        $this->assertSame('203.0.113.8', Lynx_Pv_Tool_Rate_Limiter::client_address($server, 'off'));
        $this->assertSame('198.51.100.4', Lynx_Pv_Tool_Rate_Limiter::client_address($server, 'x-forwarded-for'));
        $this->assertSame('198.51.100.9', Lynx_Pv_Tool_Rate_Limiter::client_address($server, 'cf-connecting-ip'));
        $this->assertSame('203.0.113.10', Lynx_Pv_Tool_Rate_Limiter::client_address(
            array('REMOTE_ADDR' => '203.0.113.10', 'HTTP_X_FORWARDED_FOR' => 'not-an-ip'),
            'x-forwarded-for'
        ));

        $store = array();
        $first = Lynx_Pv_Tool_Rate_Limiter::add_then_check($store, 'visitor', 1000, 2, 60);
        $second = Lynx_Pv_Tool_Rate_Limiter::add_then_check($store, 'visitor', 1001, 2, 60);
        $third = Lynx_Pv_Tool_Rate_Limiter::add_then_check($store, 'visitor', 1002, 2, 60);
        $this->assertTrue($first['allowed']);
        $this->assertSame(1, $first['count']);
        $this->assertTrue($second['allowed']);
        $this->assertSame(2, $second['count']);
        $this->assertFalse($third['allowed']);
        $this->assertSame(3, $third['count']);
        $this->assertSame(3, $store['visitor']['count']);
    }

    public function test_public_routes_for_signed_in_and_signed_out_visitors(): void {
        $this->assertTrue(Lynx_Pv_Tool_Rest::allows_public_request(false, false));
        $this->assertTrue(Lynx_Pv_Tool_Rest::allows_public_request(false, true));
        $this->assertFalse(Lynx_Pv_Tool_Rest::allows_public_request(true, false));
        $this->assertTrue(Lynx_Pv_Tool_Rest::allows_public_request(true, true));
        $this->assertSame(7, Lynx_Pv_Tool_Rest::user_for_nonce(7));
        $this->assertSame(0, Lynx_Pv_Tool_Rest::user_for_nonce(0));
        $this->assertSame(0, Lynx_Pv_Tool_Rest::user_for_nonce(false));
        $this->assertTrue(Lynx_Pv_Tool_Rest::is_nonce_route('/lynx-pv-tool/v1/nonce'));
        $this->assertTrue(Lynx_Pv_Tool_Rest::is_nonce_route('/lynx-pv-tool/v1/nonce/'));
        $this->assertFalse(Lynx_Pv_Tool_Rest::is_nonce_route('/lynx-pv-tool/v1/yield'));
    }

    public function test_rest_addresses_work_with_plain_permalinks(): void {
        $GLOBALS['lynx_plain_permalinks'] = true;
        $routes = Lynx_Pv_Tool_Rest::endpoints();
        $this->assertSame('https://example.test/?rest_route=/lynx-pv-tool/v1/geocode', $routes['geocode']);
        $this->assertSame('https://example.test/?rest_route=/lynx-pv-tool/v1/yield', $routes['yield']);
        $this->assertSame('https://example.test/?rest_route=/lynx-pv-tool/v1/nonce', $routes['nonce']);
        $joined = Lynx_Pv_Tool_Rest::with_query($routes['geocode'], array('postcode' => 'WA1 1RW'));
        $this->assertStringContainsString('rest_route=/lynx-pv-tool/v1/geocode', $joined);
        $this->assertStringContainsString('postcode=WA1%201RW', $joined);
        $this->assertDoesNotMatchRegularExpression('/\?.+\?/', $joined);
        $GLOBALS['lynx_plain_permalinks'] = false;
        $pretty = Lynx_Pv_Tool_Rest::endpoints();
        $this->assertSame('https://example.test/wp-json/lynx-pv-tool/v1/geocode', $pretty['geocode']);
    }

    public function test_leads_list_has_a_next_page(): void {
        $first = Lynx_Pv_Tool_Leads_List::pager(1, 45, 20);
        $this->assertSame(3, $first['pages']);
        $this->assertFalse($first['has_prev']);
        $this->assertTrue($first['has_next']);
        $this->assertSame(2, $first['next']);
        $middle = Lynx_Pv_Tool_Leads_List::pager(2, 45, 20);
        $this->assertTrue($middle['has_prev']);
        $this->assertTrue($middle['has_next']);
        $this->assertSame(1, $middle['prev']);
        $this->assertSame(3, $middle['next']);
        $last = Lynx_Pv_Tool_Leads_List::pager(3, 45, 20);
        $this->assertTrue($last['has_prev']);
        $this->assertFalse($last['has_next']);
        $this->assertNull($last['next']);
        $single = Lynx_Pv_Tool_Leads_List::pager(1, 20, 20);
        $this->assertSame(1, $single['pages']);
        $this->assertFalse($single['has_next']);
        $this->assertSame(1, Lynx_Pv_Tool_Leads_List::pager(9, 0, 20)['pages']);
    }

    public function test_quote_returns_a_result_without_the_rate_table(): void {
        $settings = Lynx_Pv_Tool_Options::defaults();
        $settings['capex_under50_low'] = '100';
        $settings['capex_under50_high'] = '150';
        $result = Lynx_Pv_Tool_Quote::from_request(
            array(
                'annualKwh' => 1000,
                'kwp' => 10,
                'profileSelfKwh' => 400,
                'profileExportKwh' => 600,
                'importRate' => '0.2',
                'exportRate' => '0.05',
                'usePence' => false,
                'userCapex' => '',
            ),
            $settings
        );
        $this->assertEqualsWithDelta(1000, $result['capexLow'], 0.01);
        $this->assertEqualsWithDelta(1500, $result['capexHigh'], 0.01);
        $this->assertEqualsWithDelta(110, $result['year1Saving'], 0.01);
        $this->assertSame('profile', $result['split']);
        $this->assertArrayNotHasKey('bands', $result);
        $this->assertStringNotContainsString('lowPerKwp', (string) json_encode($result));
        $public = Lynx_Pv_Tool_Economics::public_payload($settings);
        $this->assertArrayNotHasKey('bands', $public);
        $this->assertStringNotContainsString('lowPerKwp', (string) json_encode($public));
    }

    public function test_keep_enquiries_turnstile_and_shipped_carbon(): void {
        $this->assertSame('indefinite', Lynx_Pv_Tool_Options::retention(''));
        $this->assertSame('indefinite', Lynx_Pv_Tool_Options::retention('Indefinite'));
        $this->assertSame('365', Lynx_Pv_Tool_Options::retention('365'));
        $this->assertFalse(Lynx_Pv_Tool_Turnstile::required('', ''));
        $this->assertFalse(Lynx_Pv_Tool_Turnstile::required('site-key', ''));
        $this->assertTrue(Lynx_Pv_Tool_Turnstile::required('site-key', 'secret'));
        $this->assertTrue(Lynx_Pv_Tool_Turnstile::accepted(array('success' => true)));
        $this->assertFalse(Lynx_Pv_Tool_Turnstile::accepted(array('success' => false)));
        $this->assertFalse(Lynx_Pv_Tool_Turnstile::accepted(null));
        $shipped = Lynx_Pv_Tool_Plugin::ship_confirmed_defaults(array(
            'carbon_kg_per_kwh' => '',
            'retention_days' => '',
            'show_carbon' => 0,
        ));
        $this->assertSame('0.177', $shipped['carbon_kg_per_kwh']);
        $this->assertSame('2025', $shipped['carbon_year']);
        $this->assertStringContainsString('DESNZ', $shipped['carbon_source']);
        $this->assertSame(1, $shipped['show_carbon']);
        $this->assertSame('indefinite', $shipped['retention_days']);
        $kept = Lynx_Pv_Tool_Plugin::ship_confirmed_defaults(array(
            'carbon_kg_per_kwh' => '0.2',
            'show_carbon' => 0,
            'retention_days' => '30',
        ));
        $this->assertSame('0.2', $kept['carbon_kg_per_kwh']);
        $this->assertSame(0, $kept['show_carbon']);
        $this->assertSame('30', $kept['retention_days']);
        $this->assertTrue(Lynx_Pv_Tool_Economics::costs_filled(Lynx_Pv_Tool_Options::defaults()));
        $this->assertSame('800', Lynx_Pv_Tool_Options::defaults()['roof_gbp_tile_slate']);
        $this->assertSame('650', Lynx_Pv_Tool_Options::defaults()['roof_gbp_trapezoidal']);
        $this->assertSame('760', Lynx_Pv_Tool_Options::defaults()['roof_gbp_standing_seam']);
        $this->assertSame('710', Lynx_Pv_Tool_Options::defaults()['roof_gbp_flat']);
        $this->assertSame('100', Lynx_Pv_Tool_Options::defaults()['battery_gbp_per_kwh']);
        $this->assertSame('25', Lynx_Pv_Tool_Options::defaults()['battery_export_percent']);
        $this->assertSame(0, Lynx_Pv_Tool_Options::defaults()['demo_mode']);
        $live = array('lat' => 51.5, 'lon' => -0.1, 'postcode' => 'SW1A 1AA');
        $kept = Lynx_Pv_Tool_Demo::after_lookup(true, $live, 'SW1A 1AA');
        $this->assertFalse($kept['sample']);
        $this->assertNull(Lynx_Pv_Tool_Demo::after_lookup(false, null, 'WA1 1RW'));
        $sample = Lynx_Pv_Tool_Demo::after_lookup(true, null, 'M1 1AE');
        $this->assertTrue($sample['sample']);
        $this->assertSame('M1 1AE', $sample['postcode']);
        $this->assertEqualsWithDelta(53.38, $sample['lat'], 0.05);
        $this->assertStringContainsString('Warrington', $sample['note']);
        $yield = Lynx_Pv_Tool_Demo::sample_yield();
        $this->assertIsArray($yield);
        $this->assertTrue($yield['sample']);
        $this->assertCount(12, $yield['monthly']);
        $this->assertStringContainsString('PVGIS', (string) $yield['radiationDb']);
        $this->assertGreaterThan(700, $yield['eY']);
        $this->assertNull(Lynx_Pv_Tool_Demo::after_fetch(false, null));
        $real = Lynx_Pv_Tool_Demo::after_fetch(true, array('eY' => 10));
        $this->assertFalse($real['sample']);
        $filled = Lynx_Pv_Tool_Economics::apply_example(Lynx_Pv_Tool_Options::defaults());
        $this->assertSame('1', $filled['costs_example']);
        $this->assertNotSame('', $filled['capex_to250_low']);
        $this->assertTrue(Lynx_Pv_Tool_Economics::costs_filled($filled));
        $this->assertSame('800', $filled['roof_gbp_tile_slate']);
        $this->assertSame('710', $filled['roof_gbp_flat']);
        $this->assertSame('1500', $filled['grid_connection_gbp']);
        $this->assertSame('28', Lynx_Pv_Tool_Options::defaults()['import_pence']);
        $this->assertSame('9', Lynx_Pv_Tool_Options::defaults()['export_pence']);
        $this->assertSame('', Lynx_Pv_Tool_Options::defaults()['grid_connection_gbp']);
        $this->assertSame('50', Lynx_Pv_Tool_Options::defaults()['grid_connection_threshold_kwp']);
    }

    public function test_roof_price_grid_line_and_rate_override(): void {
        $this->assertSame('tileSlate', Lynx_Pv_Tool_Quote::roof_group('pitched_slate'));
        $this->assertSame('flat', Lynx_Pv_Tool_Quote::roof_group('flat_other'));
        $this->assertNull(Lynx_Pv_Tool_Quote::roof_group('pitched_unknown'));
        $rates = array('tileSlate' => 800, 'trapezoidal' => 650, 'standingSeam' => 760, 'flat' => 710);
        $bands = array(array('id' => 'to250', 'min' => 50, 'max' => 250, 'minInclusive' => true, 'maxInclusive' => true, 'lowPerKwp' => 1000, 'highPerKwp' => 1100));
        $over = Lynx_Pv_Tool_Quote::calculate(array(
            'annualKwh' => 10000,
            'kwp' => 60,
            'profileSelfKwh' => 4000,
            'profileExportKwh' => 6000,
            'importGbp' => 0.28,
            'exportGbp' => 0.09,
            'inflationPercent' => 0,
            'degradationPercent' => 0,
            'years' => 1,
            'omPerKwp' => 0,
            'bands' => $bands,
            'roofPlanes' => array(array('kwp' => 60, 'mount' => 'pitched_tile')),
            'roofRates' => $rates,
            'roofSpreadPercent' => 10,
            'gridConnectionGbp' => 1500,
            'gridThresholdKwp' => 50,
        ));
        $this->assertSame('roof', $over['pricingBasis']);
        $this->assertEqualsWithDelta(60 * 800 * 0.9, $over['capexLow'], 0.01);
        $this->assertTrue($over['gridApplies']);
        $this->assertEqualsWithDelta(1500, $over['gridGbp'], 0.01);
        $this->assertEqualsWithDelta(($over['capexLow'] + 1500) / $over['year1Saving'], $over['paybackLow'], 0.01);
        $under = Lynx_Pv_Tool_Quote::calculate(array(
            'annualKwh' => 10000,
            'kwp' => 50,
            'profileSelfKwh' => 4000,
            'profileExportKwh' => 6000,
            'importGbp' => 0.28,
            'exportGbp' => 0.09,
            'bands' => $bands,
            'roofPlanes' => array(array('kwp' => 50, 'mount' => 'flat_membrane')),
            'roofRates' => $rates,
            'roofSpreadPercent' => 10,
            'gridConnectionGbp' => 1500,
            'gridThresholdKwp' => 50,
        ));
        $this->assertFalse($under['gridApplies']);
        $this->assertNull($under['gridGbp']);
        $this->assertEqualsWithDelta(50 * 710 * 0.9, $under['capexLow'], 0.01);
        $blank = Lynx_Pv_Tool_Quote::calculate(array(
            'annualKwh' => 10000,
            'kwp' => 60,
            'profileSelfKwh' => 4000,
            'profileExportKwh' => 6000,
            'importGbp' => 0.28,
            'exportGbp' => 0.09,
            'bands' => $bands,
            'roofPlanes' => array(array('kwp' => 60, 'mount' => 'pitched_tile')),
            'roofRates' => $rates,
            'gridConnectionGbp' => null,
            'gridThresholdKwp' => 50,
        ));
        $this->assertTrue($blank['gridApplies']);
        $this->assertNull($blank['gridGbp']);
        $fallback = Lynx_Pv_Tool_Quote::calculate(array(
            'annualKwh' => 10000,
            'kwp' => 60,
            'profileSelfKwh' => 4000,
            'profileExportKwh' => 6000,
            'importGbp' => 0.28,
            'exportGbp' => 0.09,
            'bands' => $bands,
            'roofPlanes' => array(array('kwp' => 60, 'mount' => 'pitched_tile')),
            'roofRates' => array('tileSlate' => null, 'trapezoidal' => null, 'standingSeam' => null, 'flat' => null),
            'gridThresholdKwp' => 50,
        ));
        $this->assertSame('band', $fallback['pricingBasis']);
        $this->assertEqualsWithDelta(60000, $fallback['capexLow'], 0.01);
        $defaults = Lynx_Pv_Tool_Options::defaults();
        $from_defaults = Lynx_Pv_Tool_Quote::from_request(array(
            'annualKwh' => 1000,
            'kwp' => 10,
            'profileSelfKwh' => 500,
            'profileExportKwh' => 500,
            'importRate' => '',
            'exportRate' => '',
        ), $defaults);
        $this->assertEqualsWithDelta(500 * 0.28 + 500 * 0.09, $from_defaults['year1Saving'], 0.01);
        $visitor = Lynx_Pv_Tool_Quote::from_request(array(
            'annualKwh' => 1000,
            'kwp' => 10,
            'profileSelfKwh' => 500,
            'profileExportKwh' => 500,
            'importRate' => '40',
            'exportRate' => '12',
            'usePence' => true,
        ), $defaults);
        $this->assertEqualsWithDelta(500 * 0.4 + 500 * 0.12, $visitor['year1Saving'], 0.01);
        $admin = $defaults;
        $admin['import_pence'] = '30';
        $admin['export_pence'] = '10';
        $overridden = Lynx_Pv_Tool_Quote::from_request(array(
            'annualKwh' => 1000,
            'kwp' => 10,
            'profileSelfKwh' => 500,
            'profileExportKwh' => 500,
            'importRate' => '',
            'exportRate' => '',
        ), $admin);
        $this->assertEqualsWithDelta(500 * 0.3 + 500 * 0.1, $overridden['year1Saving'], 0.01);
    }

    public function test_map_tiles_are_signed_and_do_not_leak_keys(): void {
        $secret = 'tile-secret-not-a-map-key';
        $os = 'OS-KEY-SHOULD-NOT-LEAK';
        $esri = 'ESRI-KEY-SHOULD-NOT-LEAK';
        $now = 1700000000;
        $tiles = Lynx_Pv_Tool_Tiles::public_config($os, $esri, $now, 'https://example.test/wp-json/lynx-pv-tool/v1/tiles', $secret);
        $this->assertTrue($tiles['basemap']['available']);
        $this->assertTrue($tiles['imagery']['available']);
        $this->assertSame(7, $tiles['basemap']['minZoom']);
        $this->assertSame(16, $tiles['basemap']['maxZoom']);
        $this->assertSame(19, $tiles['imagery']['maxZoom']);
        $this->assertSame('Esri, Vantor, Earthstar Geographics, and the GIS User Community', $tiles['imagery']['attribution']);
        $this->assertStringContainsString('{z}/{x}/{y}', $tiles['basemap']['url']);
        $this->assertStringContainsString('exp=' . ($now + 3600), $tiles['basemap']['url']);
        $encoded = (string) json_encode($tiles);
        $this->assertStringNotContainsString($os, $encoded);
        $this->assertStringNotContainsString($esri, $encoded);
        $this->assertStringNotContainsString($secret, $encoded);
        $sig = Lynx_Pv_Tool_Tiles::signature($now + 3600, $secret);
        $this->assertTrue(Lynx_Pv_Tool_Tiles::signature_ok($now + 3600, $sig, $now, $secret));
        $this->assertFalse(Lynx_Pv_Tool_Tiles::signature_ok($now + 3600, $sig . 'aa', $now, $secret));
        $this->assertFalse(Lynx_Pv_Tool_Tiles::signature_ok($now - 1, Lynx_Pv_Tool_Tiles::signature($now - 1, $secret), $now, $secret));
        $this->assertFalse(Lynx_Pv_Tool_Tiles::signature_ok($now + 3600, '', $now, $secret));
        $empty = Lynx_Pv_Tool_Tiles::public_config('', '', $now, 'https://example.test/wp-json/lynx-pv-tool/v1/tiles', $secret);
        $this->assertFalse($empty['basemap']['available']);
        $this->assertSame('', $empty['basemap']['url']);
        $this->assertFalse($empty['imagery']['available']);
        $this->assertSame('layer', Lynx_Pv_Tool_Tiles::reject_reason('roads', '10', '1', '1'));
        $this->assertSame('zoom', Lynx_Pv_Tool_Tiles::reject_reason('basemap', '17', '1', '1'));
        $this->assertSame('zoom', Lynx_Pv_Tool_Tiles::reject_reason('imagery', '23', '1', '1'));
        $this->assertSame('tile', Lynx_Pv_Tool_Tiles::reject_reason('imagery', '2', '8', '1'));
        $this->assertSame('', Lynx_Pv_Tool_Tiles::reject_reason('basemap', '16', '1', '1'));
        $this->assertSame(502, Lynx_Pv_Tool_Tiles::upstream_failure(401)['status']);
        $this->assertSame(502, Lynx_Pv_Tool_Tiles::upstream_failure(403)['status']);
        $this->assertSame(503, Lynx_Pv_Tool_Tiles::upstream_failure(429)['status']);
        $this->assertSame(502, Lynx_Pv_Tool_Tiles::upstream_failure(500)['status']);
        $this->assertSame('private, max-age=0', Lynx_Pv_Tool_Tiles::imagery_cache_control(''));
        $this->assertSame('private, max-age=0', Lynx_Pv_Tool_Tiles::imagery_cache_control('no-store'));
        $this->assertSame('private, max-age=3600', Lynx_Pv_Tool_Tiles::imagery_cache_control('public, max-age=3600'));
        $this->assertSame('private, max-age=86400', Lynx_Pv_Tool_Tiles::imagery_cache_control('public, max-age=999999'));
        $this->assertTrue(Lynx_Pv_Tool_Tiles::cache_is_fresh($now - 10, $now));
        $this->assertFalse(Lynx_Pv_Tool_Tiles::cache_is_fresh($now - 2592001, $now));
        $dir = sys_get_temp_dir() . '/lynx-tiles-' . getmypid();
        $count = $dir . '/count.json';
        for ($i = 0; $i < 49; $i++) {
            Lynx_Pv_Tool_Tiles::record_count($count, $now);
        }
        $pending = Lynx_Pv_Tool_Tiles::read_count($count, $now);
        $this->assertSame(49, $pending['shown']);
        $this->assertSame(0, $pending['total']);
        Lynx_Pv_Tool_Tiles::record_count($count, $now);
        $flushed = Lynx_Pv_Tool_Tiles::read_count($count, $now);
        $this->assertSame(50, $flushed['total']);
        $this->assertSame(0, $flushed['pending']);
        $rate = $dir . '/rate.json';
        $this->assertTrue(Lynx_Pv_Tool_Tiles::file_allow($rate, $now, 2, 60)['allowed']);
        $this->assertTrue(Lynx_Pv_Tool_Tiles::file_allow($rate, $now, 2, 60)['allowed']);
        $this->assertFalse(Lynx_Pv_Tool_Tiles::file_allow($rate, $now, 2, 60)['allowed']);
        $built = Lynx_Pv_Tool_Public_Config::build(
            Lynx_Pv_Tool_Options::defaults(),
            array('version' => '0'),
            array('toolName' => 'Tool'),
            array(
                'restUrl' => 'https://example.test/wp-json/lynx-pv-tool/v1/',
                'nonce' => 'n',
                'markTbc' => false,
                'mapStyleUrl' => '',
                'wordingHashes' => array(),
                'fonts' => array(),
            )
        );
        $public = (string) json_encode($built);
        $this->assertFalse($built['tiles']['basemap']['available']);
        $this->assertFalse($built['tiles']['imagery']['available']);
        $this->assertStringNotContainsString('OS-KEY-SHOULD-NOT-LEAK', $public);
        $this->assertStringNotContainsString('ESRI-KEY-SHOULD-NOT-LEAK', $public);
        $this->assertSame(0, Lynx_Pv_Tool_Tiles::warn_level(''));
        $this->assertSame(600, Lynx_Pv_Tool_Tiles::warn_level('600'));
    }

    public function test_terms_of_use_url_is_hidden_until_it_is_set(): void {
        $defaults = Lynx_Pv_Tool_Options::defaults();
        $this->assertSame('', $defaults['terms_of_use_url']);
        $this->assertSame('', Lynx_Pv_Tool_Options::external_url(''));
        $this->assertSame('', Lynx_Pv_Tool_Options::external_url('   '));
        $this->assertSame('', Lynx_Pv_Tool_Options::external_url('javascript:alert(1)'));
        $this->assertSame(
            'https://lynxsustainablesolutions.co.uk/terms/',
            Lynx_Pv_Tool_Options::external_url(' https://lynxsustainablesolutions.co.uk/terms/ ')
        );

        $context = array(
            'restUrl' => 'https://example.test/wp-json/lynx-pv-tool/v1/',
            'nonce' => 'nonce',
            'markTbc' => false,
            'mapStyleUrl' => '',
            'wordingHashes' => array(),
            'fonts' => array(),
        );
        $assumptions = Lynx_Pv_Tool_Content::assumptions();
        $copy = Lynx_Pv_Tool_Content::copy();
        $empty = Lynx_Pv_Tool_Public_Config::build($defaults, $assumptions, $copy, $context);
        $this->assertSame('', $empty['termsOfUseUrl']);
        $this->assertArrayHasKey('privacyNoticeUrl', $empty);

        $set = $defaults;
        $set['terms_of_use_url'] = 'https://lynxsustainablesolutions.co.uk/terms/';
        $filled = Lynx_Pv_Tool_Public_Config::build($set, $assumptions, $copy, $context);
        $this->assertSame('https://lynxsustainablesolutions.co.uk/terms/', $filled['termsOfUseUrl']);
        $this->assertStringNotContainsString('LYNX_PV_TOOL_OS_KEY', (string) json_encode($filled));

        $GLOBALS['lynx_test_options'] = array('lynx_pv_tool_settings' => array());
        $saved = Lynx_Pv_Tool_Options::sanitize(array(
            'terms_of_use_url' => ' https://lynxsustainablesolutions.co.uk/terms/ ',
        ));
        $this->assertSame('https://lynxsustainablesolutions.co.uk/terms/', $saved['terms_of_use_url']);
        $cleared = Lynx_Pv_Tool_Options::sanitize(array('terms_of_use_url' => '   '));
        $this->assertSame('', $cleared['terms_of_use_url']);
    }

    public function test_enquiry_figures_and_assumption_dates(): void {
        $defaults = Lynx_Pv_Tool_Economics::setting_defaults();
        foreach (array('checked_cost', 'checked_rates', 'checked_carbon', 'checked_pvgis', 'checked_battery') as $key) {
            $this->assertSame('', $defaults[$key]);
            $this->assertNull(Lynx_Pv_Tool_Economics::visible_date($defaults[$key]));
        }
        foreach (Lynx_Pv_Tool_Economics::JOURNEY_IDS as $id) {
            $this->assertSame('', $defaults['journey_timing_' . $id]);
            $this->assertNull(Lynx_Pv_Tool_Economics::visible_timing($defaults['journey_timing_' . $id]));
            $this->assertNotSame('', $defaults['journey_sentence_' . $id]);
        }
        $this->assertSame('10 June 2025', Lynx_Pv_Tool_Economics::checked_date('  10 June 2025  '));
        $this->assertSame('', Lynx_Pv_Tool_Economics::checked_date('   '));
        $this->assertSame('2025', Lynx_Pv_Tool_Economics::checked_date('<b>2025</b>'));
        $this->assertSame('', Lynx_Pv_Tool_Economics::timing_text('   '));
        $this->assertSame('After the survey', Lynx_Pv_Tool_Economics::timing_text(' After the survey '));
        $this->assertSame(
            'A visit to record the roof, access and the surroundings.',
            Lynx_Pv_Tool_Economics::sentence_or_shipped('', 'A visit to record the roof, access and the surroundings.')
        );

        $GLOBALS['lynx_test_options'] = array('lynx_pv_tool_settings' => array());
        $saved = Lynx_Pv_Tool_Economics::sanitize(array(
            'checked_cost' => '  10 June 2025 ',
            'checked_rates' => '   ',
            'checked_pvgis' => '<b>March 2026</b>',
            'journey_timing_survey' => '   ',
            'journey_timing_grid' => ' After the survey ',
            'journey_sentence_survey' => '',
            'journey_sentence_proposal' => '<i>A written proposal.</i>',
        ));
        $this->assertSame('10 June 2025', $saved['checked_cost']);
        $this->assertSame('', $saved['checked_rates']);
        $this->assertSame('', $saved['checked_carbon']);
        $this->assertSame('March 2026', $saved['checked_pvgis']);
        $this->assertSame('', $saved['journey_timing_survey']);
        $this->assertSame('After the survey', $saved['journey_timing_grid']);
        $this->assertSame('A visit to record the roof, access and the surroundings.', $saved['journey_sentence_survey']);
        $this->assertSame('A written proposal.', $saved['journey_sentence_proposal']);
        $this->assertSame('800', $saved['roof_gbp_tile_slate']);
        $this->assertNull(Lynx_Pv_Tool_Economics::visible_date($saved['checked_rates']));
        $this->assertNull(Lynx_Pv_Tool_Economics::visible_timing($saved['journey_timing_survey']));

        $public = Lynx_Pv_Tool_Economics::public_payload($defaults);
        $this->assertSame('', $public['checkedDates']['cost']);
        $this->assertSame('', $public['checkedDates']['battery']);
        $this->assertCount(6, $public['journey']);
        $this->assertSame('', $public['journey'][0]['timing']);
        $this->assertSame('survey', $public['journey'][0]['id']);
        $this->assertNotSame('', $public['journey'][0]['sentence']);

        $hashes = Lynx_Pv_Tool_Content::wording_hashes();
        $bounds = Lynx_Pv_Tool_Schema::bounds_from(Lynx_Pv_Tool_Content::assumptions());
        $now = time();
        $secret = 'test-form-secret';
        $input = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 30, $secret));
        $input['enquiry'] = array(
            'postcode' => 'wa1 1rw',
            'area' => 'Warrington <b>borough</b>',
            'roofType' => 'Pitched roof, tile',
            'kwp' => '18.0 kWp',
            'annualGeneration' => '16,382 kWh',
            'annualUse' => '20,000 kWh',
            'year1Saving' => '£3,261',
            'costRange' => '£12,960 to £15,840',
            'battery' => '20 kWh',
            'address' => '1 High Street',
            'email' => 'ada@example.com',
        );
        $input['design'] = array('roofShading' => array('partial', 'banana'), 'kwpTotal' => 18);
        $ok = Lynx_Pv_Tool_Schema::validate_lead($input, $now, $bounds, $hashes, true, $secret);
        $this->assertTrue($ok['ok']);
        $this->assertSame(array('partial', 'none'), $ok['payload']['design']['roofShading']);
        $this->assertSame(18, $ok['payload']['design']['kwpTotal']);
        $this->assertSame('WA11RW', $ok['payload']['enquiry']['postcode']);
        $this->assertSame('Warrington borough', $ok['payload']['enquiry']['area']);
        $this->assertSame('Pitched roof, tile', $ok['payload']['enquiry']['roofType']);
        $this->assertSame('18.0 kWp', $ok['payload']['enquiry']['kwp']);
        $this->assertSame('16,382 kWh', $ok['payload']['enquiry']['annualGeneration']);
        $this->assertSame('20,000 kWh', $ok['payload']['enquiry']['annualUse']);
        $this->assertSame('£3,261', $ok['payload']['enquiry']['year1Saving']);
        $this->assertSame('£12,960 to £15,840', $ok['payload']['enquiry']['costRange']);
        $this->assertSame('20 kWh', $ok['payload']['enquiry']['battery']);
        $this->assertArrayNotHasKey('address', $ok['payload']['enquiry']);
        $this->assertArrayNotHasKey('email', $ok['payload']['enquiry']);

        $bad = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 30, $secret));
        $bad['enquiry'] = array('postcode' => 'not a postcode', 'area' => "Line one\nLine two");
        $cleaned = Lynx_Pv_Tool_Schema::validate_lead($bad, $now, $bounds, $hashes, true, $secret);
        $this->assertTrue($cleaned['ok']);
        $this->assertSame('', $cleaned['payload']['enquiry']['postcode']);
        $this->assertStringNotContainsString("\n", $cleaned['payload']['enquiry']['area']);

        $absent = $this->lead($hashes, Lynx_Pv_Tool_Schema::form_token($now - 30, $secret));
        $still = Lynx_Pv_Tool_Schema::validate_lead($absent, $now, $bounds, $hashes, true, $secret);
        $this->assertTrue($still['ok']);
        $this->assertSame('', $still['payload']['enquiry']['postcode']);
        $this->assertSame('', $still['payload']['enquiry']['roofType']);
        $this->assertSame('', $still['payload']['enquiry']['battery']);
    }

    /**
     * @param array<string, string> $hashes
     * @return array<string, mixed>
     */
    private function lead($hashes, $rendered) {
        return array(
            'honeypot' => '',
            'formToken' => $rendered,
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
