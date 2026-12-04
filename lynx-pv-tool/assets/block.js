(function () {
  var registerBlockType = wp.blocks.registerBlockType;
  var el = wp.element.createElement;
  var useBlockProps = wp.blockEditor.useBlockProps;
  var InspectorControls = wp.blockEditor.InspectorControls;
  var PanelBody = wp.components.PanelBody;
  var ToggleControl = wp.components.ToggleControl;
  var TextControl = wp.components.TextControl;
  var copy = window.LynxPvToolBlockCopy || {};

  registerBlockType('lynx-pv-tool/tool', {
    edit: function (props) {
      var attributes = props.attributes;
      var blockProps = useBlockProps({ className: 'lss-pvf-block-preview' });
      return el(
        'div',
        blockProps,
        el(
          InspectorControls,
          null,
          el(
            PanelBody,
            { title: copy.panelTitle || 'Tool' },
            el(ToggleControl, {
              label: copy.heroLabel || 'Show the dark hero band',
              checked: !!attributes.hero,
              onChange: function (value) {
                props.setAttributes({ hero: value });
              },
            }),
            el(TextControl, {
              label: copy.titleLabel || 'Title override',
              value: attributes.title || '',
              onChange: function (value) {
                props.setAttributes({ title: value });
              },
            })
          )
        ),
        el(
          'div',
          { style: { background: '#0E1A14', color: '#fff', padding: '24px', borderRadius: '20px' } },
          copy.logo
            ? el('img', { src: copy.logo, alt: copy.logoAlt || 'Lynx Sustainable Solutions', style: { width: '220px', height: 'auto', display: 'block', marginBottom: '12px' } })
            : el('p', { style: { color: '#52D11E', margin: 0 } }, copy.eyebrow || 'Lynx Sustainable Solutions'),
          el('h2', { style: { color: '#fff', fontWeight: 600, margin: '8px 0' } }, attributes.title || copy.name || 'Solar PV feasibility and design tool'),
          el('p', { style: { margin: 0 } }, copy.preview || 'The tool appears on the published page.')
        )
      );
    },
    save: function (props) {
      var hero = props.attributes.hero ? 'true' : 'false';
      var title = String(props.attributes.title || '').replace(/[\[\]"]/g, '').trim();
      var shortcode = '[lynx_pv_tool hero="' + hero + '"' + (title ? ' title="' + title + '"' : '') + ']';
      return el('div', { className: 'lss-pvf-shortcode-holder' }, shortcode);
    },
  });
})();
