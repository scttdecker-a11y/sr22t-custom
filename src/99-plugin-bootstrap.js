    let hasInstalledPluginInstance = false;

    const step = function (name, fn) {
        // One failing feature must not take the rest of the avionics down with it.
        try { fn(); } catch (e) { console.error('SR22T Custom: ' + name + ' failed', e); }
    };

    class Sr22tCustomPlugin extends BasePlugin {
        constructor(binder) {
            super(binder);
            // PluginSystem calls this unbound, for every component created.
            this.onComponentCreated = function (component) {
                step('stabilized approach fix', function () { patchStabilizedApproach(component); });
                step('map overlays', function () { attachMapOverlays(component); });
                step('engine page colours', function () { patchEngineTempPanel(component); });
                step('engine strip colours', function () { patchEngineStrip(component); });
                step('alternator amps', function () { patchElectricalPanel(component); });
                step('oxygen displays', function () { patchOxygenDisplays(component); });
                step('fuel entry page', function () { patchFuelEntryPage(component); });
                step('weight and balance page', function () { patchWeightBalancePage(component); });
                step('anti-ice panel', function () { patchAntiIcePanel(component); });
                step('start pages', function () { patchStartupScreen(component); });
            };
        }

        onPageSelectMenuSystemInitialized() {
            const sys = this.binder && this.binder.pageSelectMenuSystem;
            if (sys) step('page select', function () { activateMediumPageSelectEntries(sys); });
            if (sys) step('system pages in selector', function () { addSystemPagesToSelector(sys); });
        }

        onMenuSystemInitialized() {
            const b = this.binder;
            if (b && b.menuSystem) {
                step('softkeys', function () { installEasyUsabilityMenuHooks(b.menuSystem); });
                step('failure softkeys', function () { onFailureEngineMenuSystemInitialized(b.menuSystem); });
            }
            if (b && b.viewService) step('MFD pages', function () { registerMediumMfdPages(b.viewService); });
        }

        onViewServiceInitialized() {
            const b = this.binder;
            if (b && b.viewService) {
                step('waypoint submenu views', function () { wireSubmenuViewService(b.viewService); });
                step('MFD pages', function () { registerMediumMfdPages(b.viewService); });
                if (isMfdContext && b.menuSystem) step('checklist softkey', function () { wireSr22tChecklistSoftkey(b.menuSystem); });
                if (isMfdContext && b.menuSystem) startViews = b;
                if (isMfdContext && b.menuSystem) step('Cncl VNV softkey', function () { wireCnclVnv(b.menuSystem); });
                if (isMfdContext && b.menuSystem) step('ESP softkey', function () { wireEspSoftkey(b.menuSystem, b.bus); });
                if (isMfdContext && b.menuSystem) step('VSD softkeys', function () { wireVsdSoftkeys(b.menuSystem); });
                if (isMfdContext && b.menuSystem) step('oxygen softkey', function () { wireOxygenSoftkey(b.menuSystem); });
                if (isMfdContext && b.menuSystem) step('fuel entry softkeys', function () { wireFuelEntryMenu(b.menuSystem, b.bus); });
                if (isMfdContext && b.menuSystem) step('backup pump softkey', function () { wireTksSoftkey(b.menuSystem); });
                if (isMfdContext && b.menuSystem) step('system pages', function () { registerSystemPages(b.viewService, b.menuSystem, b.bus); });
            }
        }

        onInstalled() {
            if (hasInstalledPluginInstance) return;
            hasInstalledPluginInstance = true;
            const binder = this.binder;
            if (binder && binder.fms) step('missed approach load', function () { installFmsMissedApproachFix(binder.fms); });
            step('usable fuel', installUsableFuel);
            step('lnav', patchLNavComputerPrototype);
            step('fpl arrow', patchFmsUtilsArrowDisplay);
            step('approach select', patchSelectApproachUi);
            step('waypoint submenu', function () { installWaypointSubmenuSupport(binder); });
            step('usability', function () { installEasyUsabilityBusHooks(binder); });
            step('aux pages', function () { installMediumUsabilitySupport(binder); });
            step('alt knob', installAltOuterKnobApproachSnap);
            step('ils transition', function () { installIlsNavToNavFix(binder); });
            step('failure engine', function () { installAvionicsFailureSystem(binder); });
            step('com display', function () { installNavComEnhancements(binder); });
            step('SR22T autopilot', installSr22tAutopilotFixes);
            step('armed FLC on the PFD', installTakeoffArmDisplay);
            step('ESP', function () { installSr22tEsp(binder); });
            step('VNAV acknowledge', installVnavAcknowledge);
            step('speed protection', function () { installSpeedProtection(binder); });
            step('hypoxia', function () { installHypoxiaRecognition(binder); });
            step('map overlays', function () { installMapOverlays(binder); });
            step('PFD annunciations', function () { installPfdAnnunciations(binder); });
            step('voices', function () { installVoices(binder); });
            step('PFD alerts', function () { installPfdAlerts(binder); });
            step('new alerts', function () { installNewAlerts(binder); });
            step('engine model', function () { installEngineModel(binder); });
            step('TKS', function () { installTksModel(binder); });
            step('oxygen', function () { installOxygenModel(binder); });
            step('fuel and TKS carry over', function () { installFluidKeeper(binder); });
            step('electrical model', function () { installElectricalModel(binder); });
            step('electrical guard', function () { installElectricalGuard(binder); });
            step('breaker effects', function () { installBreakerEffects(binder); });
            step('COM tuning', function () { installComTuning(binder); });
            step('update notice', checkForUpdate);
            step('breaker link', function () { installBreakerLink(binder); });
            step('ESP marks', function () { installEspMarks(binder); });
            step('CDI startup', function () { installCdiStartup(binder); });
            step('magneto switch', function () { installMagSwitch(binder); });
            safeSetSimVar('L:SR22T_CUSTOM_ALIVE', 'Number', 1);
            safeSetSimVar('L:WTG1000_MOD_ALIVE', 'Number', 832); // read by the upstream Instructor Station
        }
    }

    sdk.registerPlugin(Sr22tCustomPlugin);
})();
