<?php
/**
 * Indicative cost settings. Roof-type rates ship as the figures Matt Shaw
 * approved. Size bands stay empty and are the fallback. Degradation and the
 * analysis period have labelled industry defaults.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Economics {
    const CARBON_FACTOR = '0.177';
    const CARBON_YEAR = '2025';
    const CARBON_SOURCE = 'DESNZ greenhouse gas reporting conversion factors 2025, UK electricity generated, 0.177 kg CO2e per kWh. The 2025 factors use 2023 grid data and were published on 10 June 2025.';
    const ROOF_TILE = '800';
    const ROOF_TRAPEZOIDAL = '650';
    const ROOF_STANDING = '760';
    const ROOF_FLAT = '710';
    const BATTERY_EXPORT_PERCENT = '25';
    const BATTERY_EFFICIENCY_PERCENT = '90';
    const BATTERY_GBP_PER_KWH = '100';
    const BATTERY_STEP_KWH = '5';
    const BATTERY_MIN_KWH = '5';
    const BATTERY_CAP_KWH = '200';
    const FIGURES_SHORT = 'These figures are indicative and subject to a site survey, a structural assessment, half-hourly electricity data, grid connection (DNO) approval and, where applicable, landlord or freeholder consent. Final pricing is confirmed in a formal Lynx proposal.';
    const FIGURES_FULL = 'Final pricing and a site-specific savings estimate will be confirmed in a formal Lynx proposal.';
    const JOURNEY_IDS = array('survey', 'structure', 'halfhourly', 'proposal', 'grid', 'install');

    /**
     * @return array<string, mixed>
     */
    public static function band_edges() {
        $path = LYNX_PV_TOOL_DIR . 'config/cost-bands.json';
        $decoded = json_decode((string) file_get_contents($path), true);
        $bands = is_array($decoded) && isset($decoded['bands']) && is_array($decoded['bands']) ? $decoded['bands'] : array();
        $edges = array();
        foreach ($bands as $band) {
            if (!is_array($band) || empty($band['id'])) {
                continue;
            }
            $edges[] = array(
                'id' => (string) $band['id'],
                'min' => isset($band['min']) && is_numeric($band['min']) ? (float) $band['min'] : null,
                'max' => isset($band['max']) && is_numeric($band['max']) ? (float) $band['max'] : null,
                'minInclusive' => !empty($band['minInclusive']),
                'maxInclusive' => !empty($band['maxInclusive']),
            );
        }
        return $edges;
    }

    /**
     * @param array<string, mixed> $settings
     */
    public static function costs_filled($settings) {
        foreach (array('roof_gbp_tile_slate', 'roof_gbp_trapezoidal', 'roof_gbp_standing_seam', 'roof_gbp_flat') as $key) {
            if (trim((string) ($settings[$key] ?? '')) !== '') {
                return true;
            }
        }
        foreach (self::band_edges() as $band) {
            foreach (array('low', 'high') as $side) {
                if (trim((string) ($settings['capex_' . $band['id'] . '_' . $side] ?? '')) !== '') {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * @return array<string, string>
     */
    public static function setting_defaults() {
        $defaults = array(
            'costs_example' => '0',
            'kwp_per_m2' => '0.235',
            'export_percent' => '10',
            'battery_enabled' => '0',
            'edge_setback_m' => '0.5',
            'import_pence' => '28',
            'export_pence' => '9',
            'near_shade_none_factor' => '1',
            'profile_days' => '5',
            'profile_start' => '8',
            'profile_end' => '18',
            'profile_weekend' => '0',
            'grid_connection_gbp' => '',
            'grid_connection_threshold_kwp' => '50',
            'roof_gbp_tile_slate' => self::ROOF_TILE,
            'roof_gbp_trapezoidal' => self::ROOF_TRAPEZOIDAL,
            'roof_gbp_standing_seam' => self::ROOF_STANDING,
            'roof_gbp_flat' => self::ROOF_FLAT,
            'roof_spread_percent' => '',
            'indicative_roof_rates' => '1',
            'battery_export_percent' => self::BATTERY_EXPORT_PERCENT,
            'battery_efficiency_percent' => self::BATTERY_EFFICIENCY_PERCENT,
            'battery_gbp_per_kwh' => self::BATTERY_GBP_PER_KWH,
            'battery_step_kwh' => self::BATTERY_STEP_KWH,
            'battery_min_kwh' => self::BATTERY_MIN_KWH,
            'battery_cap_kwh' => self::BATTERY_CAP_KWH,
            'figures_note_short' => self::FIGURES_SHORT,
            'figures_note' => self::FIGURES_FULL,
            'self_percent' => '',
            'inflation_percent' => '',
            'om_per_kwp' => '',
            'degradation_percent' => '0.5',
            'analysis_years' => '25',
            'carbon_kg_per_kwh' => self::CARBON_FACTOR,
            'carbon_source' => self::CARBON_SOURCE,
            'carbon_year' => self::CARBON_YEAR,
            'checked_cost' => '',
            'checked_rates' => '',
            'checked_carbon' => '',
            'checked_pvgis' => '',
            'checked_battery' => '',
        );
        foreach (self::JOURNEY_IDS as $id) {
            $defaults['journey_timing_' . $id] = '';
            $defaults['journey_sentence_' . $id] = self::shipped_sentence($id);
        }
        foreach (self::band_edges() as $band) {
            $defaults['capex_' . $band['id'] . '_low'] = '';
            $defaults['capex_' . $band['id'] . '_high'] = '';
        }
        return $defaults;
    }

    /**
     * @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    /**
     * Rates used to work out a cost on the server. Not sent to the browser.
     *
     * @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    public static function server_rates($settings) {
        $edges = self::band_edges();
        $bands = array();
        foreach ($edges as $band) {
            $bands[] = array(
                'id' => $band['id'],
                'min' => $band['min'],
                'max' => $band['max'],
                'minInclusive' => $band['minInclusive'],
                'maxInclusive' => $band['maxInclusive'],
                'lowPerKwp' => self::number_or_null($settings['capex_' . $band['id'] . '_low'] ?? ''),
                'highPerKwp' => self::number_or_null($settings['capex_' . $band['id'] . '_high'] ?? ''),
            );
        }
        $public = self::public_payload($settings);
        $public['bands'] = $bands;
        $public['roofRates'] = array(
            'tileSlate' => self::number_or_null($settings['roof_gbp_tile_slate'] ?? ''),
            'trapezoidal' => self::number_or_null($settings['roof_gbp_trapezoidal'] ?? ''),
            'standingSeam' => self::number_or_null($settings['roof_gbp_standing_seam'] ?? ''),
            'flat' => self::number_or_null($settings['roof_gbp_flat'] ?? ''),
        );
        $public['roofSpreadPercent'] = self::number_or_null($settings['roof_spread_percent'] ?? '');
        $public['gridConnectionGbp'] = self::number_or_null($settings['grid_connection_gbp'] ?? '');
        $public['gridThresholdKwp'] = self::number_or_null($settings['grid_connection_threshold_kwp'] ?? '');
        return $public;
    }

    /**
     * Browser payload. The pounds-per-kWp table is omitted on purpose.
     *
     * @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    public static function public_payload($settings) {
        return array(
            'example' => !empty($settings['costs_example']),
            'kwpPerM2' => self::number_or_null($settings['kwp_per_m2'] ?? ''),
            'exportShare' => (self::number_or_null($settings['export_percent'] ?? '') ?? 10) / 100,
            'batteryEnabled' => !empty($settings['battery_enabled']) && (string) $settings['battery_enabled'] !== '0',
            'edgeSetbackM' => self::number_or_null($settings['edge_setback_m'] ?? '') ?? 0.5,
            'importPence' => self::number_or_null($settings['import_pence'] ?? ''),
            'exportPence' => self::number_or_null($settings['export_pence'] ?? ''),
            'selfPercent' => self::number_or_null($settings['self_percent'] ?? ''),
            'inflationPercent' => self::number_or_null($settings['inflation_percent'] ?? ''),
            'omPerKwp' => self::number_or_null($settings['om_per_kwp'] ?? ''),
            'degradationPercent' => self::number_or_null($settings['degradation_percent'] ?? ''),
            'years' => self::number_or_null($settings['analysis_years'] ?? ''),
            'carbonKgPerKwh' => self::number_or_null($settings['carbon_kg_per_kwh'] ?? ''),
            'carbonSource' => trim((string) ($settings['carbon_source'] ?? '')),
            'carbonYear' => trim((string) ($settings['carbon_year'] ?? '')),
            'nearShadeNoneFactor' => self::number_or_null($settings['near_shade_none_factor'] ?? '') ?? 1,
            'profileDays' => self::number_or_null($settings['profile_days'] ?? '') ?? 5,
            'profileStart' => self::number_or_null($settings['profile_start'] ?? '') ?? 8,
            'profileEnd' => self::number_or_null($settings['profile_end'] ?? '') ?? 18,
            'profileWeekend' => self::number_or_null($settings['profile_weekend'] ?? '') ?? 0,
            'batteryExportShare' => (self::number_or_null($settings['battery_export_percent'] ?? '') ?? (float) self::BATTERY_EXPORT_PERCENT) / 100,
            'batteryEfficiency' => (self::number_or_null($settings['battery_efficiency_percent'] ?? '') ?? (float) self::BATTERY_EFFICIENCY_PERCENT) / 100,
            'batteryGbpPerKwh' => self::number_or_null($settings['battery_gbp_per_kwh'] ?? '') ?? (float) self::BATTERY_GBP_PER_KWH,
            'batteryStepKwh' => self::number_or_null($settings['battery_step_kwh'] ?? '') ?? (float) self::BATTERY_STEP_KWH,
            'batteryMinKwh' => self::number_or_null($settings['battery_min_kwh'] ?? '') ?? (float) self::BATTERY_MIN_KWH,
            'batteryCapKwh' => self::number_or_null($settings['battery_cap_kwh'] ?? '') ?? (float) self::BATTERY_CAP_KWH,
            'figuresNoteShort' => self::figures_text($settings['figures_note_short'] ?? '', self::FIGURES_SHORT),
            'figuresNote' => self::figures_text($settings['figures_note'] ?? '', self::FIGURES_FULL),
            'checkedDates' => array(
                'cost' => self::checked_date($settings['checked_cost'] ?? ''),
                'rates' => self::checked_date($settings['checked_rates'] ?? ''),
                'carbon' => self::checked_date($settings['checked_carbon'] ?? ''),
                'pvgis' => self::checked_date($settings['checked_pvgis'] ?? ''),
                'battery' => self::checked_date($settings['checked_battery'] ?? ''),
            ),
            'journey' => self::journey_public($settings),
        );
    }

    /**
     * @param mixed $value
     */
    private static function figures_text($value, $fallback) {
        $text = trim((string) $value);
        return $text !== '' ? $text : $fallback;
    }

    /**
     * A blank date stays blank. The page hides it rather than inventing one.
     *
     * @param mixed $value
     */
    public static function checked_date($value) {
        return self::plain_setting($value, 40);
    }

    /**
     * @param mixed $value
     * @return string|null
     */
    public static function visible_date($value) {
        $text = trim((string) $value);
        return $text === '' ? null : $text;
    }

    /**
     * @param mixed $value
     */
    public static function timing_text($value) {
        return self::plain_setting($value, 80);
    }

    /**
     * @param mixed $value
     * @return string|null
     */
    public static function visible_timing($value) {
        $text = trim((string) $value);
        return $text === '' ? null : $text;
    }

    /**
     * @param mixed $value
     */
    public static function sentence_or_shipped($value, $fallback) {
        $text = self::plain_setting($value, 400);
        return $text !== '' ? $text : (string) $fallback;
    }

    /**
     * @param mixed $value
     */
    public static function plain_setting($value, $max) {
        $text = trim(strip_tags((string) $value));
        $stripped = preg_replace('/[\x00-\x1F\x7F]/u', '', $text);
        $text = trim(is_string($stripped) ? $stripped : '');
        if (function_exists('mb_substr')) {
            return mb_substr($text, 0, $max);
        }
        return substr($text, 0, $max);
    }

    /**
     * @return string
     */
    public static function shipped_sentence($id) {
        $copy = Lynx_Pv_Tool_Content::copy();
        $sentence = $copy['journey']['steps'][$id]['sentence'] ?? '';
        return is_string($sentence) ? $sentence : '';
    }

    /**
     * @param array<string, mixed> $settings
     * @return array<int, array<string, string>>
     */
    public static function journey_public($settings) {
        $steps = array();
        foreach (self::JOURNEY_IDS as $id) {
            $steps[] = array(
                'id' => $id,
                'sentence' => self::sentence_or_shipped($settings['journey_sentence_' . $id] ?? '', self::shipped_sentence($id)),
                'timing' => self::timing_text($settings['journey_timing_' . $id] ?? ''),
            );
        }
        return $steps;
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, string>
     */
    public static function sanitize($input) {
        $stored = Lynx_Pv_Tool_Options::get();
        $clean = self::setting_defaults();
        $keep = static function ($key) use ($input, $stored, $clean) {
            if (!array_key_exists($key, $input)) {
                return (string) ($stored[$key] ?? $clean[$key]);
            }
            return null;
        };
        $flag = $keep('costs_example');
        $clean['costs_example'] = $flag !== null ? ($flag === '1' ? '1' : '0') : (empty($input['costs_example']) ? '0' : '1');
        $clean['kwp_per_m2'] = $keep('kwp_per_m2') ?? self::fallback_decimal($input['kwp_per_m2'] ?? '', 0, 2, '0.235');
        $clean['export_percent'] = $keep('export_percent') ?? self::fallback_decimal($input['export_percent'] ?? '', 0, 100, '10');
        $kept_battery = $keep('battery_enabled');
        $clean['battery_enabled'] = $kept_battery !== null ? (((string) $kept_battery === '1') ? '1' : '0') : (empty($input['battery_enabled']) ? '0' : '1');
        $clean['edge_setback_m'] = $keep('edge_setback_m') ?? self::fallback_decimal($input['edge_setback_m'] ?? '', 0, 5, '0.5');
        $clean['import_pence'] = $keep('import_pence') ?? self::pence_or_default($input['import_pence'] ?? '', '28');
        $clean['export_pence'] = $keep('export_pence') ?? self::pence_or_default($input['export_pence'] ?? '', '9');
        $clean['near_shade_none_factor'] = $keep('near_shade_none_factor') ?? self::fallback_decimal($input['near_shade_none_factor'] ?? '', 0, 1, '1');
        $clean['profile_days'] = $keep('profile_days') ?? self::fallback_decimal($input['profile_days'] ?? '', 1, 7, '5');
        $clean['profile_start'] = $keep('profile_start') ?? self::fallback_decimal($input['profile_start'] ?? '', 0, 23, '8');
        $clean['profile_end'] = $keep('profile_end') ?? self::fallback_decimal($input['profile_end'] ?? '', 1, 24, '18');
        $clean['profile_weekend'] = $keep('profile_weekend') ?? self::fallback_decimal($input['profile_weekend'] ?? '', 0, 100, '0');
        $clean['grid_connection_gbp'] = $keep('grid_connection_gbp') ?? self::decimal($input['grid_connection_gbp'] ?? '', 0, 1000000);
        $kept_threshold = $keep('grid_connection_threshold_kwp');
        if ($kept_threshold !== null) {
            $clean['grid_connection_threshold_kwp'] = $kept_threshold !== '' ? $kept_threshold : '50';
        } else {
            $threshold = self::decimal($input['grid_connection_threshold_kwp'] ?? '', 0, 100000);
            $clean['grid_connection_threshold_kwp'] = $threshold !== '' ? $threshold : '50';
        }
        foreach (array('roof_gbp_tile_slate', 'roof_gbp_trapezoidal', 'roof_gbp_standing_seam', 'roof_gbp_flat') as $roof_key) {
            $clean[$roof_key] = $keep($roof_key) ?? self::decimal($input[$roof_key] ?? '', 0, 10000);
        }
        $clean['roof_spread_percent'] = $keep('roof_spread_percent') ?? self::decimal($input['roof_spread_percent'] ?? '', 0, 80);
        $kept_marker = $keep('indicative_roof_rates');
        $clean['indicative_roof_rates'] = $kept_marker !== null ? ($kept_marker === '1' ? '1' : '0') : '1';
        $clean['battery_export_percent'] = $keep('battery_export_percent') ?? self::fallback_decimal($input['battery_export_percent'] ?? '', 0, 100, self::BATTERY_EXPORT_PERCENT);
        $clean['battery_efficiency_percent'] = $keep('battery_efficiency_percent') ?? self::fallback_decimal($input['battery_efficiency_percent'] ?? '', 0, 100, self::BATTERY_EFFICIENCY_PERCENT);
        $clean['battery_gbp_per_kwh'] = $keep('battery_gbp_per_kwh') ?? self::fallback_decimal($input['battery_gbp_per_kwh'] ?? '', 0, 10000, self::BATTERY_GBP_PER_KWH);
        $clean['battery_step_kwh'] = $keep('battery_step_kwh') ?? self::fallback_decimal($input['battery_step_kwh'] ?? '', 1, 500, self::BATTERY_STEP_KWH);
        $clean['battery_min_kwh'] = $keep('battery_min_kwh') ?? self::fallback_decimal($input['battery_min_kwh'] ?? '', 0, 500, self::BATTERY_MIN_KWH);
        $clean['battery_cap_kwh'] = $keep('battery_cap_kwh') ?? self::fallback_decimal($input['battery_cap_kwh'] ?? '', 1, 5000, self::BATTERY_CAP_KWH);
        $kept_short = $keep('figures_note_short');
        $clean['figures_note_short'] = $kept_short !== null
            ? self::figures_text($kept_short, self::FIGURES_SHORT)
            : self::figures_text(sanitize_textarea_field($input['figures_note_short'] ?? ''), self::FIGURES_SHORT);
        $kept_full = $keep('figures_note');
        $clean['figures_note'] = $kept_full !== null
            ? self::figures_text($kept_full, self::FIGURES_FULL)
            : self::figures_text(sanitize_textarea_field($input['figures_note'] ?? ''), self::FIGURES_FULL);
        $clean['self_percent'] = $keep('self_percent') ?? self::decimal($input['self_percent'] ?? '', 0, 100);
        $clean['inflation_percent'] = $keep('inflation_percent') ?? self::decimal($input['inflation_percent'] ?? '', 0, 20);
        $clean['om_per_kwp'] = $keep('om_per_kwp') ?? self::decimal($input['om_per_kwp'] ?? '', 0, 500);
        $kept_degradation = $keep('degradation_percent');
        if ($kept_degradation !== null) {
            $clean['degradation_percent'] = $kept_degradation !== '' ? $kept_degradation : '0.5';
        } else {
            $degradation = self::decimal($input['degradation_percent'] ?? '', 0, 5);
            $clean['degradation_percent'] = $degradation !== '' ? $degradation : '0.5';
        }
        $kept_years = $keep('analysis_years');
        if ($kept_years !== null) {
            $clean['analysis_years'] = $kept_years !== '' ? $kept_years : '25';
        } else {
            $years = self::decimal($input['analysis_years'] ?? '', 1, 40);
            $clean['analysis_years'] = $years !== '' ? (string) (int) round((float) $years) : '25';
        }
        $posted_carbon = $keep('carbon_kg_per_kwh');
        if ($posted_carbon !== null) {
            $clean['carbon_kg_per_kwh'] = $posted_carbon !== '' ? $posted_carbon : self::CARBON_FACTOR;
        } else {
            $carbon = self::decimal($input['carbon_kg_per_kwh'] ?? '', 0, 2);
            $clean['carbon_kg_per_kwh'] = $carbon !== '' ? $carbon : self::CARBON_FACTOR;
        }
        $posted_source = $keep('carbon_source');
        $clean['carbon_source'] = $posted_source !== null
            ? ($posted_source !== '' ? $posted_source : self::CARBON_SOURCE)
            : (sanitize_text_field($input['carbon_source'] ?? '') !== '' ? sanitize_text_field($input['carbon_source'] ?? '') : self::CARBON_SOURCE);
        $posted_year = $keep('carbon_year');
        $clean['carbon_year'] = $posted_year !== null
            ? ($posted_year !== '' ? $posted_year : self::CARBON_YEAR)
            : (sanitize_text_field($input['carbon_year'] ?? '') !== '' ? sanitize_text_field($input['carbon_year'] ?? '') : self::CARBON_YEAR);
        foreach (array('cost', 'rates', 'carbon', 'pvgis', 'battery') as $checked_id) {
            $key = 'checked_' . $checked_id;
            $kept_date = $keep($key);
            $clean[$key] = self::checked_date($kept_date !== null ? $kept_date : ($input[$key] ?? ''));
        }
        foreach (self::JOURNEY_IDS as $id) {
            $timing_key = 'journey_timing_' . $id;
            $kept_timing = $keep($timing_key);
            $clean[$timing_key] = self::timing_text($kept_timing !== null ? $kept_timing : ($input[$timing_key] ?? ''));
            $sentence_key = 'journey_sentence_' . $id;
            $kept_sentence = $keep($sentence_key);
            $clean[$sentence_key] = self::sentence_or_shipped(
                $kept_sentence !== null ? $kept_sentence : ($input[$sentence_key] ?? ''),
                self::shipped_sentence($id)
            );
        }
        foreach (self::band_edges() as $band) {
            foreach (array('low', 'high') as $side) {
                $key = 'capex_' . $band['id'] . '_' . $side;
                $clean[$key] = $keep($key) ?? self::decimal($input[$key] ?? '', 0, 10000);
            }
        }
        return $clean;
    }

    /**
     * Copy the example cost file into settings. The file is labelled as not a Lynx price.
     * The modelled operating-hours share still wins over the example percentage when the visitor has entered hours.
     *
     * @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    public static function apply_example($settings) {
        $path = LYNX_PV_TOOL_DIR . 'config/example-costs.json';
        $example = json_decode((string) file_get_contents($path), true);
        if (!is_array($example)) {
            return $settings;
        }
        $settings['costs_example'] = '1';
        $settings['kwp_per_m2'] = (string) $example['kwpPerM2'];
        $settings['import_pence'] = (string) $example['importPence'];
        $settings['export_pence'] = (string) $example['exportPence'];
        $settings['self_percent'] = (string) $example['selfPercent'];
        $settings['inflation_percent'] = (string) $example['inflationPercent'];
        $settings['om_per_kwp'] = (string) $example['omPerKwp'];
        $settings['degradation_percent'] = (string) $example['degradationPercent'];
        $settings['analysis_years'] = (string) $example['analysisYears'];
        $settings['carbon_kg_per_kwh'] = (string) $example['carbonKgPerKwh'];
        $settings['carbon_source'] = (string) $example['carbonSource'];
        $settings['carbon_year'] = (string) $example['carbonYear'];
        $settings['grid_connection_gbp'] = isset($example['gridConnectionGbp']) ? (string) $example['gridConnectionGbp'] : '';
        $roofs = is_array($example['roofGbpPerKwp'] ?? null) ? $example['roofGbpPerKwp'] : array();
        $settings['roof_gbp_tile_slate'] = isset($roofs['tileSlate']) ? (string) $roofs['tileSlate'] : '';
        $settings['roof_gbp_trapezoidal'] = isset($roofs['trapezoidal']) ? (string) $roofs['trapezoidal'] : '';
        $settings['roof_gbp_standing_seam'] = isset($roofs['standingSeam']) ? (string) $roofs['standingSeam'] : '';
        $settings['roof_gbp_flat'] = isset($roofs['flat']) ? (string) $roofs['flat'] : '';
        $settings['roof_spread_percent'] = isset($example['roofSpreadPercent']) ? (string) $example['roofSpreadPercent'] : '';
        $prices = is_array($example['bandsPerKwp'] ?? null) ? $example['bandsPerKwp'] : array();
        foreach (self::band_edges() as $band) {
            $pair = $prices[$band['id']] ?? array();
            $settings['capex_' . $band['id'] . '_low'] = isset($pair['low']) ? (string) $pair['low'] : '';
            $settings['capex_' . $band['id'] . '_high'] = isset($pair['high']) ? (string) $pair['high'] : '';
        }
        return $settings;
    }

    public static function load_example() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        check_admin_referer('lynx_pv_tool_load_example_costs');
        $settings = self::apply_example(Lynx_Pv_Tool_Options::get());
        update_option('lynx_pv_tool_settings', Lynx_Pv_Tool_Options::sanitize($settings));
        wp_safe_redirect(admin_url('admin.php?page=lynx-pv-tool&tab=costs&lynx_costs=example'));
        exit;
    }

    public static function clear_costs() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        check_admin_referer('lynx_pv_tool_clear_costs');
        $settings = Lynx_Pv_Tool_Options::get();
        foreach (self::setting_defaults() as $key => $value) {
            $settings[$key] = $value;
        }
        update_option('lynx_pv_tool_settings', Lynx_Pv_Tool_Options::sanitize($settings));
        wp_safe_redirect(admin_url('admin.php?page=lynx-pv-tool&tab=costs&lynx_costs=cleared'));
        exit;
    }

    /**
     * @param mixed $value
     */
    private static function number_or_null($value) {
        $text = trim((string) $value);
        if ($text === '' || !is_numeric($text)) {
            return null;
        }
        return (float) $text;
    }

    /**
     * @param mixed $value
     */
    private static function decimal($value, $min, $max) {
        $text = str_replace(',', '.', trim((string) $value));
        if ($text === '') {
            return '';
        }
        if (!preg_match('/^\d+(\.\d+)?$/', $text)) {
            return '';
        }
        $number = (float) $text;
        if ($number < $min || $number > $max) {
            return '';
        }
        return rtrim(rtrim(sprintf('%.4F', $number), '0'), '.');
    }

    /**
     * A blank import or export rate keeps the client default. It is not treated as zero.
     *
     * @param mixed $value
     */
    private static function pence_or_default($value, $fallback) {
        $pence = self::decimal($value, 0, 200);
        return $pence !== '' ? $pence : $fallback;
    }

    /**
     * @param mixed $value
     */
    private static function fallback_decimal($value, $min, $max, $fallback) {
        $parsed = self::decimal($value, $min, $max);
        return $parsed !== '' ? $parsed : $fallback;
    }
}
