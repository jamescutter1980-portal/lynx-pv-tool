<?php
/**
 * Plugin Name: Lynx PV Feasibility Tool
 * Description: Indicative solar PV feasibility and design tool for commercial buildings, for the Lynx Sustainable Solutions website.
 * Version: 0.7.0
 * Requires at least: 6.6
 * Requires PHP: 8.1
 * Author: Lynx Sustainable Solutions
 * Text Domain: lynx-pv-tool
 * Domain Path: /languages
 *
 * Proprietary. All rights reserved, Lynx Sustainable Solutions.
 * Not for distribution on WordPress.org.
 * Comfortaa font files are included under the SIL Open Font License.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

define('LYNX_PV_TOOL_VERSION', '0.7.0');
define('LYNX_PV_TOOL_DB_VERSION', '4');
define('LYNX_PV_TOOL_FILE', __FILE__);
define('LYNX_PV_TOOL_DIR', plugin_dir_path(__FILE__));
define('LYNX_PV_TOOL_URL', plugin_dir_url(__FILE__));

require_once LYNX_PV_TOOL_DIR . 'includes/class-content.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-options.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-economics.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-turnstile.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-demo.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-quote.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-schema.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-rate-limiter.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-tiles.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-cache.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-assets.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-shortcode.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-block.php';
require_once LYNX_PV_TOOL_DIR . 'includes/rest/class-rest.php';
require_once LYNX_PV_TOOL_DIR . 'includes/rest/class-geocode.php';
require_once LYNX_PV_TOOL_DIR . 'includes/rest/class-yield.php';
require_once LYNX_PV_TOOL_DIR . 'includes/rest/class-lead.php';
require_once LYNX_PV_TOOL_DIR . 'includes/rest/class-public-config.php';
require_once LYNX_PV_TOOL_DIR . 'includes/leads/class-encryption.php';
require_once LYNX_PV_TOOL_DIR . 'includes/leads/class-leads-store.php';
require_once LYNX_PV_TOOL_DIR . 'includes/leads/class-exporter.php';
require_once LYNX_PV_TOOL_DIR . 'includes/crm/class-adapter.php';
require_once LYNX_PV_TOOL_DIR . 'includes/crm/class-email-notify.php';
require_once LYNX_PV_TOOL_DIR . 'includes/crm/class-webhook.php';
require_once LYNX_PV_TOOL_DIR . 'includes/admin/class-settings.php';
require_once LYNX_PV_TOOL_DIR . 'includes/admin/class-leads-list.php';
require_once LYNX_PV_TOOL_DIR . 'includes/admin/class-assumptions-editor.php';
require_once LYNX_PV_TOOL_DIR . 'includes/class-plugin.php';

register_activation_hook(__FILE__, array('Lynx_Pv_Tool_Plugin', 'activate'));
register_deactivation_hook(__FILE__, array('Lynx_Pv_Tool_Plugin', 'deactivate'));
add_action('plugins_loaded', array('Lynx_Pv_Tool_Plugin', 'boot'));
