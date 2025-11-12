/**
 * Customize Dialog Handler
 * Manages the customize item dialog with tabs and all functionality
 * Now uses centralized state manager for reactive updates
 */

import { resolveEntity, getItemIcon, getRarityColor, getTypeFromSlotId } from './utils.js';
import { 
  ITEM_SUBTYPES, 
  RARITY_MAP, 
  getAssetUrlSync,
  getSubtypeIconPath,
  getAugmentsForItemType,
  getLegendaryItemsForType,
  parseAugmentDescription
} from './game-data.js';
import { stateManager } from './state-manager.js';
import {
  PLACEHOLDER_MANUFACTURERS,
  PLACEHOLDER_ELEMENTS,
  PLACEHOLDER_LEGENDARY_BASES,
  PLACEHOLDER_RARITIES
} from './placeholder-data.js';

export class CustomizeDialog {
  constructor(containerId, gameData) {
    this.container = document.getElementById(containerId);
    this.gameData = gameData;
    
    // Store gameData in state
    stateManager.setState({ gameData });
    
    // Subscribe to state changes and re-render when dialog state changes
    this.unsubscribe = stateManager.subscribe((state) => {
      // Re-render if dialog-related state changed
      if (state.dialogOpen !== undefined || 
          state.currentSlotId !== undefined || 
          state.currentItem !== undefined || 
          state.activeTab !== undefined) {
        console.log('[CustomizeDialog] State changed, re-rendering');
        this.render();
      }
    });
    
    // Set up event delegation on stable container
    this.setupEventDelegation();
    
    this.render();
  }
  
  setupEventDelegation() {
    // Attach all event handlers to stable container
    this.container.addEventListener('click', (e) => {
      const state = stateManager.getState();
      
      // Tab switching - match extracted structure
      const tabBtn = e.target.closest('._header_7vwnc_4[data-tab]');
      if (tabBtn) {
        e.preventDefault();
        e.stopPropagation();
        const tabIndex = parseInt(tabBtn.dataset.tab);
        console.log('[CustomizeDialog] Tab clicked:', tabIndex);
        stateManager.setState({ activeTab: tabIndex });
        return;
      }
      
      // Close button
      if (e.target.closest('.customize-dialog__close')) {
        e.preventDefault();
        e.stopPropagation();
        console.log('[CustomizeDialog] Close button clicked');
        this.close();
        return;
      }
      
      // Create item buttons
      const createBtn = e.target.closest('button[data-action="create"]');
      if (createBtn) {
        e.preventDefault();
        e.stopPropagation();
        console.log('[CustomizeDialog] Create item button clicked:', createBtn.dataset);
        this.createItem(
          createBtn.dataset.type,
          createBtn.dataset.subtype,
          parseInt(createBtn.dataset.rarity)
        );
        return;
      }
      
      // Save button
      if (e.target.closest('#save-item-btn')) {
        e.preventDefault();
        e.stopPropagation();
        console.log('[CustomizeDialog] Save button clicked');
        this.saveItem();
        return;
      }
      
      // Augment items
      const augmentItem = e.target.closest('.augment-item[data-augment-id]');
      if (augmentItem) {
        e.preventDefault();
        e.stopPropagation();
        const augmentId = augmentItem.dataset.augmentId;
        console.log('[CustomizeDialog] Augment clicked:', augmentId);
        this.toggleAugment(augmentId);
        return;
      }
    });
    
    // Handle input changes (rarity, manufacturer, element)
    this.container.addEventListener('change', (e) => {
      const state = stateManager.getState();
      const currentItem = state.currentItem;
      
      if (!currentItem) return;
      
      // Rarity select
      if (e.target.id === 'rarity-select') {
        const rarity = parseInt(e.target.value);
        console.log('[CustomizeDialog] Rarity changed:', rarity);
        stateManager.setState({
          currentItem: {
            ...currentItem,
            customAttr: {
              ...currentItem.customAttr,
              rarity: rarity
            }
          }
        });
        return;
      }
      
      // Manufacturer select
      if (e.target.id === 'manufacturer-select') {
        const manufacturerId = e.target.value || null;
        console.log('[CustomizeDialog] Manufacturer changed:', manufacturerId);
        const customAttr = { ...currentItem.customAttr };
        if (manufacturerId) {
          customAttr.manufacturerId = manufacturerId;
        } else {
          delete customAttr.manufacturerId;
        }
        stateManager.setState({
          currentItem: {
            ...currentItem,
            customAttr
          }
        });
        return;
      }
      
      // Element select
      if (e.target.id === 'element-select') {
        const elementId = e.target.value || null;
        console.log('[CustomizeDialog] Element changed:', elementId);
        const customAttr = { ...currentItem.customAttr };
        if (elementId) {
          customAttr.elementId = elementId;
        } else {
          delete customAttr.elementId;
        }
        stateManager.setState({
          currentItem: {
            ...currentItem,
            customAttr
          }
        });
        return;
      }
      
      // Legendary base select
      if (e.target.id === 'legendary-base-select') {
        const legendaryBase = e.target.value || null;
        console.log('[CustomizeDialog] Legendary base changed:', legendaryBase);
        const customAttr = { ...currentItem.customAttr };
        if (legendaryBase) {
          customAttr.legendaryBase = legendaryBase;
        } else {
          delete customAttr.legendaryBase;
        }
        stateManager.setState({
          currentItem: {
            ...currentItem,
            customAttr
          }
        });
        return;
      }
    });
    
    // Handle augment search
    this.container.addEventListener('input', (e) => {
      if (e.target.id === 'augment-search') {
        const searchTerm = e.target.value.toLowerCase();
        console.log('[CustomizeDialog] Augment search:', searchTerm);
        this.filterAugments(searchTerm);
        return;
      }
    });
  }
  
  render() {
    const state = stateManager.getState();
    const activeTab = state.activeTab || 0;
    const dialogOpen = state.dialogOpen || false;
    
    console.log('[CustomizeDialog] Rendering with state:', { activeTab, dialogOpen, currentSlotId: state.currentSlotId });
    
    // Set display based on dialogOpen state
    this.container.style.display = dialogOpen ? 'flex' : 'none';
    
    if (!dialogOpen) {
      return; // Don't render if dialog is closed
    }
    
    // Use extracted HTML structure with exact class names
    // The container itself becomes the backdrop, and we create the modal inside
    this.container.innerHTML = `
      <div class="_modal_fumir_1 _Editor_xylv7_1">
        <div class="_content_fumir_15">
          <span class="_close_fumir_29 customize-dialog__close"><span></span></span>
          <div class="_Editor__inner_xylv7_2">
            <div class="_ScrollBox_zbxir_1 _ScrollBox--horizontal_zbxir_45 _scrollBox_7vwnc_1 _scrollBox--default_7vwnc_66 _Editor__tabHeader_xylv7_12">
              <div class="_ScrollBox__inner_zbxir_5 _ScrollBox__inner--horizontal_zbxir_49">
                <div class="_headersWrapper_7vwnc_4" style="gap: 24px;">
                  <div class="_headers_7vwnc_4" style="gap: 24px;">
                    <div class="_header_7vwnc_4 ${activeTab === 0 ? '_headerActive_7vwnc_30' : '_headerInactive_7vwnc_35'}" data-tab="0" style="cursor: pointer;">
                      <span class="_headerText_7vwnc_17">Select Item</span>
                    </div>
                    <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 512 512" class="_Editor__tabChevron_xylv7_8" height="16" width="16" xmlns="http://www.w3.org/2000/svg">
                      <path d="M294.1 256L167 129c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.3 34 0L345 239c9.1 9.1 9.3 23.7.7 33.1L201.1 417c-4.7 4.7-10.9 7-17 7s-12.3-2.3-17-7c-9.4-9.4-9.4-24.6 0-33.9l127-127.1z"></path>
                    </svg>
                    <div class="_header_7vwnc_4 ${activeTab === 1 ? '_headerActive_7vwnc_30' : '_headerInactive_7vwnc_35'}" data-tab="1" style="cursor: pointer;">
                      <span class="_headerText_7vwnc_17">Customize Item</span>
                    </div>
                    <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 512 512" class="_Editor__tabChevron_xylv7_8" height="16" width="16" xmlns="http://www.w3.org/2000/svg">
                      <path d="M294.1 256L167 129c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.3 34 0L345 239c9.1 9.1 9.3 23.7.7 33.1L201.1 417c-4.7 4.7-10.9 7-17 7s-12.3-2.3-17-7c-9.4-9.4-9.4-24.6 0-33.9l127-127.1z"></path>
                    </svg>
                    <div class="_header_7vwnc_4 ${activeTab === 2 ? '_headerActive_7vwnc_30' : '_headerInactive_7vwnc_35'}" data-tab="2" style="cursor: pointer;">
                      <span class="_headerText_7vwnc_17">Select Augment</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="_container_7vwnc_97">
              <div class="_tab_7vwnc_98 ${activeTab === 0 ? '_visible_7vwnc_100' : ''}" data-tab-index="0">
                <div class="_ScrollBox_zbxir_1 _ScrollBox--vertical_zbxir_28 _Editor__tabContent_xylv7_16">
                  <div class="_ScrollBox__inner_zbxir_5 _ScrollBox__inner--vertical_zbxir_32 _Editor__tabContentInner_xylv7_21" id="customize-dialog-tab-content-0">
                    <!-- Tab content will be populated dynamically -->
                  </div>
                </div>
              </div>
              <div class="_tab_7vwnc_98 ${activeTab === 1 ? '_visible_7vwnc_100' : ''}" data-tab-index="1">
                <div class="_ScrollBox_zbxir_1 _ScrollBox--vertical_zbxir_28 _Editor__tabContent_xylv7_16">
                  <div class="_ScrollBox__inner_zbxir_5 _ScrollBox__inner--vertical_zbxir_32 _Editor__tabContentInner_xylv7_21" id="customize-dialog-tab-content-1">
                    <!-- Tab content will be populated dynamically -->
                  </div>
                </div>
              </div>
              <div class="_tab_7vwnc_98 ${activeTab === 2 ? '_visible_7vwnc_100' : ''}" data-tab-index="2">
                <div class="_ScrollBox_zbxir_1 _ScrollBox--vertical_zbxir_28 _Editor__tabContent_xylv7_16">
                  <div class="_ScrollBox__inner_zbxir_5 _ScrollBox__inner--vertical_zbxir_32 _Editor__tabContentInner_xylv7_21" id="customize-dialog-tab-content-2">
                    <!-- Tab content will be populated dynamically -->
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    
    // Close on backdrop click (clicking outside the modal content)
    const modalContent = this.container.querySelector('._content_fumir_15');
    if (modalContent) {
      modalContent.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent clicks inside modal from closing it
      });
    }
    
    // Close when clicking the backdrop (the _modal_fumir_1 element)
    const modalBackdrop = this.container.querySelector('._modal_fumir_1');
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', (e) => {
        // Only close if clicking directly on the backdrop, not on the content
        if (e.target === modalBackdrop || e.target === this.container) {
          this.close();
        }
      });
    }
    
    // Render tab content
    this.renderTabContent();
  }
  
  updateTabs() {
    const state = stateManager.getState();
    const activeTab = state.activeTab || 0;
    
    // Update tab headers
    const tabs = this.container.querySelectorAll('._header_7vwnc_4[data-tab]');
    tabs.forEach((tab) => {
      const tabIndex = parseInt(tab.dataset.tab);
      if (tabIndex === activeTab) {
        tab.classList.remove('_headerInactive_7vwnc_35');
        tab.classList.add('_headerActive_7vwnc_30');
      } else {
        tab.classList.remove('_headerActive_7vwnc_30');
        tab.classList.add('_headerInactive_7vwnc_35');
      }
    });
    
    // Update tab visibility
    const tabContainers = this.container.querySelectorAll('._tab_7vwnc_98');
    tabContainers.forEach((tabContainer, index) => {
      if (index === activeTab) {
        tabContainer.classList.add('_visible_7vwnc_100');
      } else {
        tabContainer.classList.remove('_visible_7vwnc_100');
      }
    });
  }
  
  renderTabContent() {
    const state = stateManager.getState();
    const activeTab = state.activeTab || 0;
    
    console.log('[CustomizeDialog] renderTabContent, activeTab:', activeTab);
    
    // Render all tabs but only show the active one
    const content0 = this.container.querySelector('#customize-dialog-tab-content-0');
    const content1 = this.container.querySelector('#customize-dialog-tab-content-1');
    const content2 = this.container.querySelector('#customize-dialog-tab-content-2');
    
    if (content0) {
      content0.innerHTML = this.renderSelectItemTab();
    }
    if (content1) {
      content1.innerHTML = this.renderCustomizeItemTab();
    }
    if (content2) {
      content2.innerHTML = this.renderSelectAugmentTab();
    }
    
    // Update tab active states and visibility
    this.updateTabs();
  }
  
  renderSelectItemTab() {
    const state = stateManager.getState();
    const currentSlotId = state.currentSlotId;
    const currentItem = state.currentItem;
    
    console.log('[CustomizeDialog] renderSelectItemTab, currentSlotId:', currentSlotId, 'currentItem:', currentItem);
    
    // Handle case where slotId is not set yet
    if (!currentSlotId) {
      return '<p>Please select a slot first.</p>';
    }
    
    const entityType = getTypeFromSlotId(currentSlotId);
    const subtypes = ITEM_SUBTYPES[entityType] || [];
    
    console.log('[CustomizeDialog] Entity type:', entityType, 'Subtypes:', subtypes);
    
    let html = '<div class="_Editor__baseSelector_xylv7_74">';
    html += '<span class="_Editor__subTitle_xylv7_103">Create New Item</span>';
    
    // Purple row (Epic/Rarity 3)
    html += '<div class="_Editor__baseSelectorInner_xylv7_80">';
    subtypes.forEach(([id, name]) => {
      const isActive = currentItem?.customAttr?.type === id && currentItem?.customAttr?.rarity === 3;
      const iconPath = getSubtypeIconPath(id);
      const iconUrl = getAssetUrlSync(iconPath);
      const iconUrlWithScope = iconUrl.includes('?') ? iconUrl + '&scope=mask' : iconUrl + '?scope=mask';
      
      html += `
        <button class="_Card_okol8_1 _Editor__base_xylv7_74 ${isActive ? '_Editor__base--active_xylv7_74' : ''}" 
                data-action="create" data-type="${entityType}" data-subtype="${id}" data-rarity="3" 
                style="cursor: pointer; border: none; background: transparent; padding: 0;">
          <div class="_TintedImage2_1wodz_11 _Editor__baseIcon_xylv7_115 _Editor__baseIcon--purple_xylv7_115">
            <img class="_TintedImage2__img_1wodz_17" src="${iconUrl}" alt="${name}" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/assets/${iconPath}'">
            <div class="_TintedImage2__layer_1wodz_21" style="mask-image: url('${iconUrlWithScope}'); background-color: rgb(185, 76, 220);"></div>
          </div>
          <span class="_Editor__baseText_xylv7_103">${name}</span>
        </button>
      `;
    });
    html += '</div>';
    
    // Yellow/Orange row (Legendary/Rarity 4)
    html += '<div class="_Editor__baseSelectorInner_xylv7_80">';
    subtypes.forEach(([id, name]) => {
      const isActive = currentItem?.customAttr?.type === id && currentItem?.customAttr?.rarity === 4;
      const iconPath = getSubtypeIconPath(id);
      const iconUrl = getAssetUrlSync(iconPath);
      const iconUrlWithScope = iconUrl.includes('?') ? iconUrl + '&scope=mask' : iconUrl + '?scope=mask';
      
      html += `
        <button class="_Card_okol8_1 _Editor__base_xylv7_74 ${isActive ? '_Editor__base--active_xylv7_74' : ''}" 
                data-action="create" data-type="${entityType}" data-subtype="${id}" data-rarity="4" 
                style="cursor: pointer; border: none; background: transparent; padding: 0;">
          <div class="_TintedImage2_1wodz_11 _Editor__baseIcon_xylv7_115 _Editor__baseIcon--yellow_xylv7_115">
            <img class="_TintedImage2__img_1wodz_17" src="${iconUrl}" alt="${name}" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/assets/${iconPath}'">
            <div class="_TintedImage2__layer_1wodz_21" style="mask-image: url('${iconUrlWithScope}'); background-color: rgb(255, 218, 0);"></div>
          </div>
          <span class="_Editor__baseText_xylv7_103">${name}</span>
        </button>
      `;
    });
    html += '</div>';
    
    html += '</div>';
    
    // Event delegation handled by setupEventDelegation - no need to attach here
    
    return html;
  }
  
  renderCustomizeItemTab() {
    const state = stateManager.getState();
    const currentItem = state.currentItem;
    const gameData = state.gameData || this.gameData;
    
    console.log('[CustomizeDialog] renderCustomizeItemTab, currentItem:', currentItem);
    
    if (!currentItem) {
      return '<p>No item selected. Please select an item first.</p>';
    }
    
    const entity = resolveEntity(currentItem, gameData);
    const rarity = currentItem.customAttr?.rarity ?? 0;
    const manufacturerId = currentItem.customAttr?.manufacturerId;
    const elementId = currentItem.customAttr?.elementId;
    const legendaryBase = currentItem.customAttr?.legendaryBase;
    const subtype = currentItem.customAttr?.type || 'pistol'; // Default to pistol for now
    
    // Placeholder stats for now
    const itemStats = {
      'cooldown': 30,
      'damage': 500,
      'radius': 5,
      'charges': 2
    };
    
    // Get item title - use manufacturer + subtype if available
    const manufacturerName = manufacturerId ? (gameData?.manufacturers?.[manufacturerId]?.name || PLACEHOLDER_MANUFACTURERS.find(m => m.id === manufacturerId)?.name || manufacturerId) : '';
    const itemTitle = manufacturerName && subtype ? `${manufacturerName} ${subtype.charAt(0).toUpperCase() + subtype.slice(1)}` : (entity.subtype || 'Item');
    
    let html = `
      <div class="_ScrollBox_zbxir_1 _ScrollBox--vertical_zbxir_28 _Editor__itemEditor_xylv7_129">
        <div class="_ScrollBox__inner_zbxir_5 _ScrollBox__inner--vertical_zbxir_32 _Editor__itemEditorInner_xylv7_134">
          <div class="_ItemTooltip_a6apu_1">
            <div class="_ItemTooltip__inner_a6apu_13">
              <div class="_ItemTooltip__sideQualityIndicator_a6apu_83 _ItemTooltip__sideQualityIndicator--left_a6apu_89" style="background: ${RARITY_MAP[rarity]?.border || 'rgb(120, 111, 23)'};"></div>
              <div class="_ItemTooltip__sideQualityIndicator_a6apu_83 _ItemTooltip__sideQualityIndicator--right_a6apu_93" style="background: ${RARITY_MAP[rarity]?.border || 'rgb(120, 111, 23)'};"></div>
              <div class="_ItemTooltip__lineTop_a6apu_57" style="background: ${RARITY_MAP[rarity]?.border || 'rgb(193, 120, 15)'};">
                <div class="_ItemTooltip__lineTopSegment_a6apu_68 _ItemTooltip__lineTop--left_a6apu_74" style="background: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"></div>
                <div class="_ItemTooltip__lineTopSegment_a6apu_68 _ItemTooltip__lineTop--right_a6apu_78" style="background: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"></div>
              </div>
              <div class="_Header_126qe_1">
                <div class="_Header__content_126qe_19">
                  <div class="_Header__backgroundWrapper_126qe_130">
                    <div class="_Header__background_126qe_130" style="background: radial-gradient(circle at left -70%, ${RARITY_MAP[rarity]?.backgroundGradientStart || 'rgb(110, 76, 26)'} 0%, ${RARITY_MAP[rarity]?.backgroundGradientEnd || 'rgb(42, 42, 35)'} 50%);"></div>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" class="_Header__triangle_126qe_151 _Header__triangle--left_126qe_157" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(120, 111, 23)'};"><g fill="none" stroke="currentColor"><line x1="0" y1="50" x2="0" y2="0" stroke-width="10"></line><line x1="0" y1="50" x2="50" y2="50" stroke-width="10"></line><line x1="0" y1="0" x2="50" y2="50" stroke-width="5"></line></g></svg>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" class="_Header__triangle_126qe_151 _Header__triangle--right_126qe_162" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(120, 111, 23)'};"><g fill="none" stroke="currentColor"><line x1="0" y1="50" x2="0" y2="0" stroke-width="10"></line><line x1="0" y1="50" x2="50" y2="50" stroke-width="10"></line><line x1="0" y1="0" x2="50" y2="50" stroke-width="5"></line></g></svg>
                  </div>
                  <div class="_Header__left_126qe_28">
                    <span class="_Header__title_126qe_9">${itemTitle}</span>
                    <div class="_Rarity_kd0w2_1">
                      <div class="_Rarity__container_kd0w2_9">
                        <span class="_Rarity__delimiter_kd0w2_17 _Rarity__delimiter--start_kd0w2_23" style="background-color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"></span>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 18" class="_Rarity__triangle_kd0w2_33" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"><path d="M14.5 0 L19.5 0 L34 15.5 L31.5 18 L2.5 18 L0 15.5 Z" fill="currentColor" stroke="none"></path></svg>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 18" class="_Rarity__triangle_kd0w2_33 _Rarity__triangle--odd_kd0w2_40" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"><path d="M14.5 0 L19.5 0 L34 15.5 L31.5 18 L2.5 18 L0 15.5 Z" fill="currentColor" stroke="none"></path></svg>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 18" class="_Rarity__triangle_kd0w2_33" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"><path d="M14.5 0 L19.5 0 L34 15.5 L31.5 18 L2.5 18 L0 15.5 Z" fill="currentColor" stroke="none"></path></svg>
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 18" class="_Rarity__triangle_kd0w2_33 _Rarity__triangle--odd_kd0w2_40" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"><path d="M14.5 0 L19.5 0 L34 15.5 L31.5 18 L2.5 18 L0 15.5 Z" fill="currentColor" stroke="none"></path></svg>
                        <span class="_Rarity__delimiter_kd0w2_17 _Rarity__delimiter--end_kd0w2_28" style="background-color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};"></span>
                      </div>
                      <span class="_Rarity__type_kd0w2_45" style="color: ${RARITY_MAP[rarity]?.border || 'rgb(255, 218, 0)'};">
                        <div class="_wrapper_gu7k1_1 _Header__raritySelect_126qe_15">
                          <div class="_select_gu7k1_4">
                            <span class="_valueWrapper_gu7k1_33">
                              <select id="rarity-select" class="_value_gu7k1_33" style="background: transparent; border: none; color: inherit; font-family: inherit; font-size: inherit; width: 100%;">
                                ${PLACEHOLDER_RARITIES.map(r => `<option value="${r.value}" ${r.value === rarity ? 'selected' : ''}>${r.name}</option>`).join('')}
                              </select>
                            </span>
                            <button class="_buttonWrapper_gu7k1_59" type="button" tabindex="-1" aria-haspopup="listbox" aria-expanded="false" data-headlessui-state="">
                              <span class="_button_gu7k1_59">
                                <span class="_chevron_gu7k1_78">
                                  <span class="_icon_oogph_1 _testEnabled_gu7k1_87" style="mask-image: url(&quot;https://assets-ng.maxroll.gg/images/chevron-right.svg?scope=mask&quot;); width: 20px; height: 20px;"></span>
                                </span>
                              </span>
                            </button>
                          </div>
                        </div>
                      </span>
                    </div>
                  </div>
                  <div class="_Header__right_126qe_40">
                    <span class="_Header__level_126qe_51">Lvl <input type="text" class="_input_1c119_1 _Header__levelInput_126qe_61" value="50"></span>
                    <div class="_Header__genericItemIconWrapper_126qe_66">
                      <img src="${getAssetUrlSync(getSubtypeIconPath(subtype))}" class="_Image_1wodz_1 _Header__genericItemIcon_126qe_66" width="66" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/assets/${getSubtypeIconPath(subtype)}'">
                    </div>
                    <div class="_Header__manufacturerIconWrapper_126qe_96">
                      <img src="${getAssetUrlSync(`icons/manufacturer/${manufacturerId || 'jakobs'}-header-logo.webp`)}" alt="${manufacturerId || 'Jakobs'}" class="_Image_1wodz_1 _Header__manufacturerIcon_126qe_96" width="124" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/icons/manufacturer/jakobs-header-logo.webp'">
                    </div>
                  </div>
                </div>
              </div>
              <div class="_ItemTooltip__content_a6apu_48">
                <div class="_ItemTooltip__lineBottom_a6apu_112" style="background: ${RARITY_MAP[rarity]?.border || 'rgb(161, 144, 15)'};"></div>
                <div class="_ItemStats_1cmgw_1">
                  ${Object.entries(itemStats).map(([statName, statValue]) => `
                    <div class="_ItemStats__statWrapper_1cmgw_6" style="width: calc(25%);">
                      <div class="_ItemStats__statBackground_1cmgw_14"></div>
                      <div class="_ItemStats__stat_1cmgw_6">
                        <img src="${getAssetUrlSync(`stat-icons/${statName}.webp`)}" class="_Image_1wodz_1 _ItemStats__statIcon_1cmgw_32" width="24" height="24" title="${statName}" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/assets/stat-icons/${statName}.webp'">
                        <span class="_ItemStats__statName_1cmgw_38">${statName.charAt(0).toUpperCase() + statName.slice(1)}</span>
                        <div class="_ItemStats__statValueWrapper_1cmgw_44 _ItemStats__statValueWrapper--active_1cmgw_55">
                          <div class="_ItemStats__statValue_1cmgw_44">
                            <input type="text" class="_input_1c119_1 _ItemStats__statInput_1cmgw_65" value="${statValue}">
                          </div>
                        </div>
                      </div>
                      <img src="${getAssetUrlSync('tooltip/stat-separator.webp')}" class="_Image_1wodz_1 _ItemStats__statSeparator_1cmgw_72" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/assets/tooltip/stat-separator.webp'">
                    </div>
                  `).join('')}
                </div>
                
                <!-- Element selector -->
                <div class="_WeaponElementalDamage_9l8or_1">
                  <div class="_wrapper_gu7k1_1 _sm-md_gu7k1_198 _WeaponElementalDamage__elementAdd_9l8or_88">
                    <div class="_select_gu7k1_4">
                      <span class="_valueWrapper_gu7k1_33">
                        <select id="element-select" class="_value_gu7k1_33" style="background: transparent; border: none; color: inherit; font-family: inherit; font-size: inherit; width: 100%;">
                          <option value="">Add Element...</option>
                          ${(gameData?.elements ? Object.entries(gameData.elements) : PLACEHOLDER_ELEMENTS.map(e => [e.id, e])).map(([id, elem]) => {
                            const name = elem.name || elem;
                            const isSelected = elementId === id;
                            return `<option value="${id}" ${isSelected ? 'selected' : ''}>${name}</option>`;
                          }).join('')}
                        </select>
                      </span>
                      <button class="_buttonWrapper_gu7k1_59" type="button" tabindex="-1" aria-haspopup="listbox" aria-expanded="false" data-headlessui-state="">
                        <span class="_button_gu7k1_59">
                          <span class="_chevron_gu7k1_78">
                            <span class="_icon_oogph_1 _testEnabled_gu7k1_87" style="mask-image: url(&quot;https://assets-ng.maxroll.gg/images/chevron-right.svg?scope=mask&quot;); width: 20px; height: 20px;"></span>
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
                
                <!-- Legendary Base selector -->
                ${rarity === 4 && (entity.type === 'bl4-weapon' || entity.type === 'bl4-ordnance') ? `
                  <div class="_ItemTooltip__selectGroup_a6apu_180">
                    <span class="_ItemTooltip__selectLabel_a6apu_187">Select Legendary Base</span>
                    <div class="_wrapper_gu7k1_1 _sm-md_gu7k1_198 _ItemTooltip__selectBox_a6apu_192">
                      <div class="_select_gu7k1_4">
                        <span class="_valueWrapper_gu7k1_33">
                          <select id="legendary-base-select" class="_value_gu7k1_33" style="background: transparent; border: none; color: inherit; font-family: inherit; font-size: inherit; width: 100%;">
                            <option value="">Select</option>
                            ${(PLACEHOLDER_LEGENDARY_BASES[subtype] || PLACEHOLDER_LEGENDARY_BASES.pistol).map((baseName) => {
                              const isSelected = legendaryBase === baseName;
                              return `<option value="${baseName}" ${isSelected ? 'selected' : ''}>${baseName}</option>`;
                            }).join('')}
                          </select>
                        </span>
                        <button class="_buttonWrapper_gu7k1_59" type="button" tabindex="-1" aria-haspopup="listbox" aria-expanded="false" data-headlessui-state="">
                          <span class="_button_gu7k1_59">
                            <span class="_chevron_gu7k1_78">
                              <span class="_icon_oogph_1 _testEnabled_gu7k1_87" style="mask-image: url(&quot;https://assets-ng.maxroll.gg/images/chevron-right.svg?scope=mask&quot;); width: 20px; height: 20px;"></span>
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ` : ''}
                
                <!-- Manufacturer selector -->
                ${(entity.type === 'bl4-weapon' || entity.type === 'bl4-ordnance' || entity.type === 'bl4-shield') ? `
                  <div class="_ItemTooltip__selectGroup_a6apu_180">
                    <span class="_ItemTooltip__selectLabel_a6apu_187">Select Manufacturer</span>
                    <div class="_wrapper_gu7k1_1 _sm-md_gu7k1_198 _ItemTooltip__selectBox_a6apu_192">
                      <div class="_select_gu7k1_4">
                        <span class="_valueWrapper_gu7k1_33">
                          <select id="manufacturer-select" class="_value_gu7k1_33" style="background: transparent; border: none; color: inherit; font-family: inherit; font-size: inherit; width: 100%;">
                            <option value="">Select Manufacturer...</option>
                            ${(gameData?.manufacturers ? Object.entries(gameData.manufacturers) : PLACEHOLDER_MANUFACTURERS.map(m => [m.id, m])).map(([id, mfr]) => {
                              const name = mfr.name || mfr;
                              const isSelected = manufacturerId === id;
                              return `<option value="${id}" ${isSelected ? 'selected' : ''}>${name}</option>`;
                            }).join('')}
                          </select>
                        </span>
                        <button class="_buttonWrapper_gu7k1_59" type="button" tabindex="-1" aria-haspopup="listbox" aria-expanded="false" data-headlessui-state="">
                          <span class="_button_gu7k1_59">
                            <span class="_chevron_gu7k1_78">
                              <span class="_icon_oogph_1 _testEnabled_gu7k1_87" style="mask-image: url(&quot;https://assets-ng.maxroll.gg/images/chevron-right.svg?scope=mask&quot;); width: 20px; height: 20px;"></span>
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ` : ''}
                
                <!-- Manufacturer Augment section -->
                <div class="_ItemAugmentList_1jqln_1">
                  <span class="_ItemAugmentList__title_1jqln_6">Manufacturer Augment</span>
                  <div class="_ItemAugmentList__augmentWrapper_1jqln_13">
                    <div class="_ItemAugmentList__augment_1jqln_13">
                      <div class="_ItemAugmentList__augmentIconWrapper_1jqln_26 _ItemAugmentList__augmentIconWrapper--editable_1jqln_33">
                        <div class="_ItemAugmentList__augmentIconBackground_1jqln_47"></div>
                        <div class="_ItemAugmentList__augmentIconAdd_1jqln_62">+</div>
                      </div>
                      <div class="_ItemAugmentList__augmentDescription_1jqln_68">
                        <div class="_ItemAugmentList__augmentDescriptionInner_1jqln_74"></div>
                      </div>
                      <button class="_button_aqxx1_1 _sm_aqxx1_54 _danger2_aqxx1_151 _ItemAugmentList__deleteBtn_1jqln_37">
                        <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 512 512" color="rgb(var(--maxroll-color-red-2))" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg" style="color: rgb(var(--maxroll-color-red-2));"><path d="M128 405.429C128 428.846 147.198 448 170.667 448h170.667C364.802 448 384 428.846 384 405.429V160H128v245.429zM416 96h-80l-26.785-32H202.786L176 96H96v32h320V96z"></path></svg>
                      </button>
                    </div>
                  </div>
                  <span class="_ItemAugmentList__title_1jqln_6">Generic Augments</span>
                  <div class="_ItemAugmentList__augmentWrapper_1jqln_13">
                    <div class="_ItemAugmentList__augment_1jqln_13">
                      <div class="_ItemAugmentList__augmentIconWrapper_1jqln_26 _ItemAugmentList__augmentIconWrapper--editable_1jqln_33">
                        <div class="_ItemAugmentList__augmentIconBackground_1jqln_47"></div>
                        <div class="_ItemAugmentList__augmentIconAdd_1jqln_62">+</div>
                      </div>
                      <div class="_ItemAugmentList__augmentDescription_1jqln_68">
                        <div class="_ItemAugmentList__augmentDescriptionInner_1jqln_74"></div>
                      </div>
                      <button class="_button_aqxx1_1 _sm_aqxx1_54 _danger2_aqxx1_151 _ItemAugmentList__deleteBtn_1jqln_37">
                        <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 512 512" color="rgb(var(--maxroll-color-red-2))" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg" style="color: rgb(var(--maxroll-color-red-2));"><path d="M128 405.429C128 428.846 147.198 448 170.667 448h170.667C364.802 448 384 428.846 384 405.429V160H128v245.429zM416 96h-80l-26.785-32H202.786L176 96H96v32h320V96z"></path></svg>
                      </button>
                    </div>
                  </div>
                </div>
                
                <!-- Firmware section -->
                <div class="_Firmware_1yy9b_1">
                  <div class="_SegmentedLineSeparator_g5juj_1" style="gap: 3px;">
                    <div style="background: rgb(255, 124, 0); width: 5px; height: 2px;"></div>
                    <div style="background: rgb(23, 57, 74); width: 100%; height: 2px;"></div>
                    <div style="background: rgb(255, 124, 0); width: 5px; height: 2px;"></div>
                  </div>
                  <div class="_wrapper_gu7k1_1 _sm-md_gu7k1_198">
                    <div class="_select_gu7k1_4">
                      <span class="_valueWrapper_gu7k1_33">
                        <span class="_value_gu7k1_33">Select firmware...</span>
                      </span>
                      <button class="_buttonWrapper_gu7k1_59" type="button" tabindex="-1" aria-haspopup="listbox" aria-expanded="false" data-headlessui-state="">
                        <span class="_button_gu7k1_59">
                          <span class="_chevron_gu7k1_78">
                            <span class="_icon_oogph_1 _testEnabled_gu7k1_87" style="mask-image: url(&quot;https://assets-ng.maxroll.gg/images/chevron-right.svg?scope=mask&quot;); width: 20px; height: 20px;"></span>
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
                
                <!-- Manufacturer Banner -->
                ${manufacturerId ? `
                  <div class="_ManufacturerBanner_vxzfk_1">
                    <img src="${getAssetUrlSync(`icons/manufacturer/${manufacturerId}-banner.webp`)}" alt="${manufacturerId}" class="_Image_1wodz_1 _ManufacturerBanner__icon_vxzfk_10" onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/icons/manufacturer/${manufacturerId}-banner.webp'">
                  </div>
                ` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    
    return html;
  }
  
  renderSelectAugmentTab() {
    const state = stateManager.getState();
    const currentItem = state.currentItem;
    const currentSlotId = state.currentSlotId;
    const gameData = state.gameData || this.gameData;
    
    console.log('[CustomizeDialog] renderSelectAugmentTab, currentItem:', currentItem, 'currentSlotId:', currentSlotId);
    
    if (!currentItem || !currentSlotId) {
      return '<p>Please select an item first.</p>';
    }
    
    const entityType = getTypeFromSlotId(currentSlotId);
    const augments = getAugmentsForItemType(gameData, entityType, currentItem);
    const currentAugmentIds = currentItem.customAttr?.augmentIds || [];
    
    console.log('[CustomizeDialog] Entity type:', entityType, 'Augments found:', augments.length);
    
    let html = '<div style="padding: 16px;">';
    
    // Search bar
    html += '<input type="text" id="augment-search" placeholder="Search..." style="width: 100%; padding: 8px; margin-bottom: 16px; background: rgb(var(--maxroll-color-dark-4)); border: 1px solid rgb(var(--maxroll-color-dark-5)); color: rgb(var(--maxroll-color-white-2)); border-radius: 4px; font-family: var(--maxroll-font-sans);">';
    
    // Augment list
    html += '<div id="augment-list" style="max-height: 400px; overflow-y: auto;">';
    
    if (augments.length === 0) {
      html += '<p style="color: rgb(var(--maxroll-color-grey-2)); text-align: center; padding: 32px;">No augments available for this item type.</p>';
    } else {
      augments.forEach((augment, index) => {
        const isSelected = currentAugmentIds.includes(augment.id);
        const description = parseAugmentDescription(augment.description || '');
        const iconUrl = getAssetUrlSync(augment.icon || 'icons/item-augments/augment-default.webp');
        
        html += `
          <div class="augment-item" data-augment-id="${augment.id}" 
               style="padding: 12px; margin-bottom: 8px; background: ${isSelected ? 'rgba(53, 146, 255, 0.2)' : 'rgb(var(--maxroll-color-dark-4))'}; 
                      border: 1px solid ${isSelected ? 'rgb(var(--maxroll-color-blue-2))' : 'rgb(var(--maxroll-color-dark-5))'}; 
                      border-radius: 4px; cursor: pointer; display: flex; align-items: center; gap: 12px;"
               onmouseover="this.style.background='rgba(53, 146, 255, 0.1)'" 
               onmouseout="this.style.background='${isSelected ? 'rgba(53, 146, 255, 0.2)' : 'rgb(var(--maxroll-color-dark-4))'}'">
            <img src="${iconUrl}" alt="" style="width: 32px; height: 32px; flex-shrink: 0;" 
                 onerror="this.src='https://assets-ng.maxroll.gg/bl4-tools/assets/db/assets/icons/item-augments/augment-default.webp'">
            <div style="flex: 1;">
              <div style="color: rgb(var(--maxroll-color-white-1)); font-weight: 500; margin-bottom: 4px;">${augment.id}</div>
              <div style="color: rgb(var(--maxroll-color-grey-2)); font-size: 12px;">${description}</div>
            </div>
            ${isSelected ? '<span style="color: rgb(var(--maxroll-color-blue-2));">✓</span>' : ''}
          </div>
        `;
      });
    }
    
    html += '</div>'; // augment-list
    html += '</div>'; // padding container
    
    // Event delegation handled by setupEventDelegation - no need to attach here
    
    return html;
  }
  
  filterAugments(searchTerm) {
    const items = document.querySelectorAll('.augment-item');
    items.forEach(item => {
      const text = item.textContent.toLowerCase();
      item.style.display = text.includes(searchTerm) ? 'flex' : 'none';
    });
  }
  
  toggleAugment(augmentId) {
    const state = stateManager.getState();
    const currentItem = state.currentItem;
    
    if (!currentItem) return;
    
    const customAttr = { ...currentItem.customAttr };
    if (!customAttr.augmentIds) {
      customAttr.augmentIds = [];
    }
    
    const augmentIds = [...customAttr.augmentIds];
    const index = augmentIds.indexOf(augmentId);
    if (index > -1) {
      augmentIds.splice(index, 1);
    } else {
      augmentIds.push(augmentId);
    }
    
    customAttr.augmentIds = augmentIds;
    
    console.log('[CustomizeDialog] Toggling augment:', augmentId, 'New list:', augmentIds);
    
    stateManager.setState({
      currentItem: {
        ...currentItem,
        customAttr
      }
    });
    
    // Re-render will happen automatically via subscription
  }
  
  createItem(entityType, subtype, rarity) {
    console.log('[CustomizeDialog] createItem called:', entityType, subtype, rarity);
    
    const item = {
      type: entityType,
      id: '',
      customAttr: {
        rarity: rarity
      }
    };
    
    if (entityType === 'bl4-weapon' || entityType === 'bl4-ordnance' || entityType === 'bl4-shield') {
      item.customAttr.type = subtype;
    }
    
    stateManager.setState({
      currentItem: item,
      activeTab: 1 // Switch to customize tab
    });
    
    // Re-render will happen automatically via subscription
  }
  
  saveItem() {
    const state = stateManager.getState();
    const currentItem = state.currentItem;
    const onSaveCallback = state.onSaveCallback;
    
    console.log('[CustomizeDialog] saveItem called, currentItem:', currentItem);
    
    if (onSaveCallback && currentItem) {
      onSaveCallback(currentItem);
    }
    this.close();
  }
  
  open(slotId, currentItem, onSave) {
    console.log('[CustomizeDialog] open called:', slotId, currentItem);
    
    // Deep clone the item if it exists
    let item = null;
    if (currentItem && Object.keys(currentItem).length > 0) {
      item = JSON.parse(JSON.stringify(currentItem));
    }
    
    stateManager.setState({
      currentSlotId: slotId,
      currentItem: item,
      activeTab: item ? 1 : 0, // Go to customize tab if item exists, else select item tab
      dialogOpen: true,
      onSaveCallback: onSave
    });
    
    // Re-render will happen automatically via subscription
    console.log('[CustomizeDialog] Dialog opened, state:', stateManager.getState());
  }
  
  close() {
    console.log('[CustomizeDialog] close called');
    
    stateManager.setState({
      dialogOpen: false,
      currentSlotId: null,
      currentItem: null,
      onSaveCallback: null
    });
    
    // Re-render will happen automatically via subscription
  }
  
  /**
   * Cleanup - unsubscribe from state changes
   */
  destroy() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }
}

// Export for use in main app
export default CustomizeDialog;

