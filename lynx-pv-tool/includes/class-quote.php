<?php
/**
 * Cost result for the browser. The pounds-per-kWp bands stay on the server.
 *
 * The arithmetic matches core/src/finance.ts. A missing price is never zero.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Quote {
    /**
     * @param array<string, mixed> $body
     * @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    public static function from_request($body, $settings) {
        $body = is_array($body) ? $body : array();
        $use_pence = !empty($body['usePence']);
        $visitor_import = self::visitor_rate($body['importRate'] ?? '', $use_pence);
        $export_text = trim((string) ($body['exportRate'] ?? ''));
        $visitor_export = $export_text === '' ? null : self::visitor_rate($export_text, $use_pence);
        $economics = Lynx_Pv_Tool_Economics::server_rates($settings);
        $import = $visitor_import !== null ? $visitor_import : self::pence_to_pounds($economics['importPence']);
        $export = $visitor_export !== null ? $visitor_export : self::pence_to_pounds($economics['exportPence']);
        return self::calculate(
            array(
                'annualKwh' => self::bounded($body['annualKwh'] ?? null, 0, 50000000),
                'kwp' => self::bounded($body['kwp'] ?? null, 0, 100000),
                'profileSelfKwh' => self::bounded($body['profileSelfKwh'] ?? null, -0.0001, 50000000),
                'profileExportKwh' => self::bounded($body['profileExportKwh'] ?? null, -0.0001, 50000000),
                'selfPercent' => $economics['selfPercent'],
                'importGbp' => $import,
                'exportGbp' => $export,
                'inflationPercent' => $economics['inflationPercent'],
                'degradationPercent' => $economics['degradationPercent'],
                'years' => $economics['years'],
                'omPerKwp' => $economics['omPerKwp'],
                'bands' => $economics['bands'],
                'userCapex' => self::bounded($body['userCapex'] ?? null, 0, 1000000000),
                'carbonKgPerKwh' => $economics['carbonKgPerKwh'],
                'roofPlanes' => is_array($body['roofPlanes'] ?? null) ? $body['roofPlanes'] : array(),
                'roofRates' => $economics['roofRates'],
                'roofSpreadPercent' => $economics['roofSpreadPercent'],
                'gridConnectionGbp' => $economics['gridConnectionGbp'],
                'gridThresholdKwp' => $economics['gridThresholdKwp'],
            )
        );
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public static function calculate($input) {
        $empty = self::blank();
        $kwp = self::positive($input['kwp'] ?? null);
        $annual = self::positive($input['annualKwh'] ?? null);
        $bands = is_array($input['bands'] ?? null) ? $input['bands'] : array();
        $band = $kwp === null ? null : self::band_for_size($kwp, $bands);
        $per_kwp = $band ? self::priced($band['lowPerKwp'] ?? null, $band['highPerKwp'] ?? null) : null;
        if ($kwp !== null && $per_kwp) {
            $empty['capexLow'] = $per_kwp['low'] * $kwp;
            $empty['capexHigh'] = $per_kwp['high'] * $kwp;
            $empty['pricingBasis'] = 'band';
        }
        if ($kwp !== null) {
            $from_roof = self::roof_installation(
                $kwp,
                is_array($input['roofPlanes'] ?? null) ? $input['roofPlanes'] : array(),
                is_array($input['roofRates'] ?? null) ? $input['roofRates'] : array(),
                self::number_or_null($input['roofSpreadPercent'] ?? null)
            );
            if ($from_roof !== null) {
                $empty['capexLow'] = $from_roof['low'];
                $empty['capexHigh'] = $from_roof['high'];
                $empty['pricingBasis'] = 'roof';
            }
        }
        $threshold = self::number_or_null($input['gridThresholdKwp'] ?? null);
        $quoted_grid = self::number_or_null($input['gridConnectionGbp'] ?? null);
        $applies = $kwp !== null && $threshold !== null && $kwp > $threshold;
        $empty['gridApplies'] = $applies;
        $empty['gridGbp'] = $applies && $quoted_grid !== null && $quoted_grid >= 0 ? $quoted_grid : null;
        $grid_extra = $empty['gridGbp'] === null ? 0.0 : (float) $empty['gridGbp'];

        $self = null;
        $export_kwh = null;
        $profile_self = self::number_or_null($input['profileSelfKwh'] ?? null);
        $profile_export = self::number_or_null($input['profileExportKwh'] ?? null);
        $self_percent = self::number_or_null($input['selfPercent'] ?? null);
        if ($profile_self !== null && $profile_export !== null && $annual !== null) {
            $self = $profile_self;
            $export_kwh = $profile_export;
            $empty['split'] = 'profile';
        } elseif ($self_percent !== null && $annual !== null && $self_percent >= 0 && $self_percent <= 100) {
            $self = $annual * ($self_percent / 100);
            $export_kwh = $annual - $self;
            $empty['split'] = 'setting';
        }
        $empty['selfKwh'] = $self;
        $empty['exportKwh'] = $export_kwh;

        $import = self::number_or_null($input['importGbp'] ?? null);
        $export_rate_in = self::number_or_null($input['exportGbp'] ?? null);
        $import_known = $import !== null && ($self === null || $self === 0.0 || $import >= 0);
        $export_known = $export_rate_in !== null || $export_kwh === 0.0;
        if ($self !== null && $export_kwh !== null && $import !== null && $export_known && $import_known) {
            $export_rate = $export_kwh === 0.0 ? 0.0 : (float) $export_rate_in;
            $empty['year1Saving'] = $self * $import + $export_kwh * $export_rate;
        }

        $user_capex = self::positive($input['userCapex'] ?? null);
        if ($empty['year1Saving'] !== null && $empty['year1Saving'] > 0) {
            if ($empty['capexLow'] !== null) {
                $empty['paybackLow'] = self::simple_payback($empty['capexLow'] + $grid_extra, $empty['year1Saving']);
            }
            if ($empty['capexHigh'] !== null) {
                $empty['paybackHigh'] = self::simple_payback($empty['capexHigh'] + $grid_extra, $empty['year1Saving']);
            }
            if ($user_capex !== null) {
                $empty['userPayback'] = self::simple_payback($user_capex + $grid_extra, $empty['year1Saving']);
            }
        }

        $carbon = self::number_or_null($input['carbonKgPerKwh'] ?? null);
        if ($annual !== null && $carbon !== null && $carbon >= 0) {
            $empty['carbonAnnualKg'] = $annual * $carbon;
        }

        $years_in = self::number_or_null($input['years'] ?? null);
        $degradation_for_carbon = self::number_or_null($input['degradationPercent'] ?? null);
        $years_for_carbon = $years_in !== null && $years_in >= 1 ? (int) floor($years_in) : null;
        if ($annual !== null && $carbon !== null && $carbon >= 0 && $years_for_carbon !== null && $degradation_for_carbon !== null && $degradation_for_carbon < 100) {
            $lifetime = 0.0;
            for ($year = 1; $year <= $years_for_carbon; $year++) {
                $lifetime += $annual * pow(1 - $degradation_for_carbon / 100, $year - 1);
            }
            $empty['carbonLifetimeKg'] = $lifetime * $carbon;
        }

        $years = $years_in !== null && $years_in >= 1 ? (int) floor($years_in) : null;
        $inflation = self::number_or_null($input['inflationPercent'] ?? null);
        $degradation = self::number_or_null($input['degradationPercent'] ?? null);
        $om = self::number_or_null($input['omPerKwp'] ?? null);
        $can = $years !== null
            && $annual !== null
            && $self !== null
            && $export_kwh !== null
            && $import !== null
            && $export_known
            && $inflation !== null
            && $degradation !== null
            && $om !== null
            && $kwp !== null
            && $degradation < 100;
        if (!$can || $years === null || $self === null || $export_kwh === null || $import === null || $inflation === null || $degradation === null || $om === null || $kwp === null) {
            return $empty;
        }

        $export_rate = $export_kwh === 0.0 ? 0.0 : (float) $export_rate_in;
        $year_net = array();
        $gross_total = 0.0;
        for ($year = 1; $year <= $years; $year++) {
            $gen_scale = pow(1 - $degradation / 100, $year - 1);
            $price_scale = pow(1 + $inflation / 100, $year - 1);
            $gross = ($self * $import + $export_kwh * $export_rate) * $gen_scale * $price_scale;
            $net = $gross - ($om * $kwp * $price_scale);
            $year_net[] = $net;
            $gross_total += $net;
        }
        $empty['cumulativeGross'] = $gross_total;
        if ($user_capex !== null) {
            $empty['cumulativeNetLow'] = $gross_total - $user_capex - $grid_extra;
            $empty['cumulativeNetHigh'] = $gross_total - $user_capex - $grid_extra;
            $empty['cumulativeNet'] = $gross_total - $user_capex - $grid_extra;
            $empty['savingBasis'] = 'net';
        } elseif ($empty['capexLow'] !== null && $empty['capexHigh'] !== null) {
            $net_of_high = $gross_total - $empty['capexHigh'] - $grid_extra;
            $net_of_low = $gross_total - $empty['capexLow'] - $grid_extra;
            $empty['cumulativeNetLow'] = min($net_of_high, $net_of_low);
            $empty['cumulativeNetHigh'] = max($net_of_high, $net_of_low);
            $empty['cumulativeNet'] = null;
            $empty['savingBasis'] = 'net';
        } else {
            $empty['savingBasis'] = 'gross';
            $empty['cumulativeNet'] = null;
        }

        if ($empty['capexLow'] === null || $empty['capexHigh'] === null) {
            return $empty;
        }
        $capex_mid = ($empty['capexLow'] + $empty['capexHigh']) / 2;
        $opening = $capex_mid + $grid_extra;
        $cashflow = array(array('year' => 0, 'cumulative' => -$opening));
        $running = -$opening;
        $breakeven = null;
        foreach ($year_net as $index => $net) {
            $running += $net;
            $year = $index + 1;
            $cashflow[] = array('year' => $year, 'cumulative' => $running);
            if ($breakeven === null && $running >= 0) {
                $breakeven = $year;
            }
        }
        $empty['cashflow'] = $cashflow;
        $empty['breakevenYear'] = $breakeven;
        return $empty;
    }

    /**
     * @return array<string, mixed>
     */
    public static function blank() {
        return array(
            'capexLow' => null,
            'capexHigh' => null,
            'year1Saving' => null,
            'paybackLow' => null,
            'paybackHigh' => null,
            'userPayback' => null,
            'cumulativeNet' => null,
            'cashflow' => null,
            'breakevenYear' => null,
            'carbonAnnualKg' => null,
            'carbonLifetimeKg' => null,
            'selfKwh' => null,
            'exportKwh' => null,
            'split' => 'none',
            'cumulativeGross' => null,
            'cumulativeNetLow' => null,
            'cumulativeNetHigh' => null,
            'savingBasis' => 'none',
            'gridApplies' => false,
            'gridGbp' => null,
            'pricingBasis' => 'none',
        );
    }

    /**
     * @param array<int, array<string, mixed>> $bands
     * @return array<string, mixed>|null
     */
    public static function roof_group($mount) {
        $mount = (string) $mount;
        if ($mount === 'pitched_tile' || $mount === 'pitched_slate') {
            return 'tileSlate';
        }
        if ($mount === 'pitched_metal') {
            return 'trapezoidal';
        }
        if ($mount === 'pitched_standing_seam') {
            return 'standingSeam';
        }
        if ($mount === 'flat_membrane' || $mount === 'flat_concrete' || $mount === 'flat_other') {
            return 'flat';
        }
        return null;
    }

    /**
     * @param array<int, array<string, mixed>> $planes
     * @param array<string, mixed> $rates
     * @return array{low: float, high: float}|null
     */
    public static function roof_installation($total_kwp, $planes, $rates, $spread_percent) {
        $labelled = array();
        foreach ($planes as $plane) {
            if (!is_array($plane) || self::roof_group($plane['mount'] ?? '') === null) {
                continue;
            }
            $labelled[] = $plane;
        }
        if ($labelled === array()) {
            return null;
        }
        $weighted = array();
        foreach ($labelled as $plane) {
            $plane_kwp = self::number_or_null($plane['kwp'] ?? null);
            if ($plane_kwp !== null && $plane_kwp > 0) {
                $weighted[] = $plane;
            }
        }
        $source = $weighted !== array() ? $weighted : $labelled;
        $groups = array();
        foreach ($source as $plane) {
            $group = self::roof_group($plane['mount'] ?? '');
            $rate = $group !== null && isset($rates[$group]) ? self::number_or_null($rates[$group]) : null;
            if ($rate === null || $rate < 0) {
                return null;
            }
            $groups[$group] = $rate;
        }
        if (count($groups) === 1) {
            $base = $total_kwp * (float) reset($groups);
        } else {
            $sum_kwp = 0.0;
            $sum_cost = 0.0;
            foreach ($source as $plane) {
                $plane_kwp = self::number_or_null($plane['kwp'] ?? null);
                $group = self::roof_group($plane['mount'] ?? '');
                $rate = $group !== null ? (float) $groups[$group] : 0.0;
                if ($plane_kwp === null) {
                    return null;
                }
                $sum_kwp += $plane_kwp;
                $sum_cost += $plane_kwp * $rate;
            }
            if ($sum_kwp <= 0) {
                return null;
            }
            $base = $sum_cost * ($total_kwp / $sum_kwp);
        }
        $spread = $spread_percent !== null && $spread_percent > 0 ? $spread_percent / 100 : 0.0;
        $low = $base * (1 - $spread);
        $high = $base * (1 + $spread);
        return $low <= $high ? array('low' => $low, 'high' => $high) : array('low' => $high, 'high' => $low);
    }

    public static function band_for_size($kwp, $bands) {
        foreach ($bands as $band) {
            if (!is_array($band)) {
                continue;
            }
            $min = self::number_or_null($band['min'] ?? null);
            $max = self::number_or_null($band['max'] ?? null);
            $above = $min === null || (!empty($band['minInclusive']) ? $kwp >= $min : $kwp > $min);
            $below = $max === null || (!empty($band['maxInclusive']) ? $kwp <= $max : $kwp < $max);
            if ($above && $below) {
                return $band;
            }
        }
        return null;
    }

    /**
     * @return array{low: float, high: float}|null
     */
    private static function priced($low, $high) {
        $low = self::number_or_null($low);
        $high = self::number_or_null($high);
        if ($low === null && $high === null) {
            return null;
        }
        $next_low = $low === null ? $high : $low;
        $next_high = $high === null ? $low : $high;
        if ($next_low === null || $next_high === null || $next_low < 0 || $next_high < 0) {
            return null;
        }
        return $next_low <= $next_high
            ? array('low' => $next_low, 'high' => $next_high)
            : array('low' => $next_high, 'high' => $next_low);
    }

    /**
     * @param float $capex
     * @param float $benefit
     */
    private static function simple_payback($capex, $benefit) {
        if ($capex <= 0 || $benefit <= 0) {
            return null;
        }
        return $capex / $benefit;
    }

    /**
     * @param mixed $value
     */
    private static function number_or_null($value) {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_numeric($value)) {
            return null;
        }
        return (float) $value;
    }

    /**
     * @param mixed $value
     */
    private static function positive($value) {
        $number = self::number_or_null($value);
        if ($number === null || $number <= 0) {
            return null;
        }
        return $number;
    }

    /**
     * @param mixed $value
     */
    private static function bounded($value, $min, $max) {
        $number = self::number_or_null($value);
        if ($number === null || $number <= $min || $number > $max) {
            return null;
        }
        return $number;
    }

    /**
     * @param mixed $value
     */
    private static function visitor_rate($value, $use_pence) {
        $number = self::number_or_null(is_string($value) ? str_replace(',', '.', trim($value)) : $value);
        if ($number === null || $number < 0 || $number > ($use_pence ? 200 : 2)) {
            return null;
        }
        return $use_pence ? $number / 100 : $number;
    }

    /**
     * @param mixed $pence
     */
    private static function pence_to_pounds($pence) {
        $number = self::number_or_null($pence);
        return $number === null ? null : $number / 100;
    }
}
