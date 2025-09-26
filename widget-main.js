// ZK - Subathon Timer Element SDK - Simplified Version - martinricard
// Created: 2025-09-26 20:44:47 UTC
// Repository: https://github.com/martinricard/zk-subathon-widget
// Based on StreamElements official pattern - NO INFINITE LOOPS

// Register bindable data variables - EXACT same as StreamElements example
window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_timeleft", 
  displayName: "Subathon Time Left", 
  value: "06:00:00", 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_subT1Addition", 
  displayName: "Time add for T1 Sub", 
  value: 180, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_subT2Addition", 
  displayName: "Time add for T2 Sub", 
  value: 180, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_subT3Addition", 
  displayName: "Time add for T3 Sub", 
  value: 180, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_subAddition", 
  displayName: "Time add for Other Subs", 
  value: 180, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_tipAddition", 
  displayName: "Time add for tip", 
  value: 300, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_cheerAddition", 
  displayName: "Time add for cheer", 
  value: 300, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_followAddition", 
  displayName: "Time add for follow", 
  value: 30, 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_message", 
  displayName: "Current Subathon Message", 
  value: "", 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_pauseMessage", 
  displayName: "Message when Subathon is paused", 
  value: "Paused...", 
  categoryName: "Subathon" 
});

window.widget.bindableData.registerBindableDataVariable({ 
  key: "subathon_endMessage", 
  displayName: "Message when Subathon ended", 
  value: "Time's up!", 
  categoryName: "Subathon" 
});

// Demo variables
var demoDuration = 6 * 3600; // 6 hours
var demoMode = false;

// Register persistent storage - SIMPLIFIED
window.widget.persistentStorage.registerPersistentDataVariable({
  key: "state",
  defaultValue: "stop"
});

window.widget.persistentStorage.registerPersistentDataVariable({
  key: "pauseDuration", 
  defaultValue: 0
});

window.widget.persistentStorage.registerPersistentDataVariable({
  key: "targetDate",
  defaultValue: Date.now()
});

// Service module - SIMPLIFIED pattern
window.widget.serviceModules.registerServiceModuleProvider({
  getServiceModuleMetadata() {
    return {
      displayName: 'ZK Subathon Timer by martinricard',
      description: 'Professional subathon timer with smart deduplication and chat commands'
    };
  },

  async createServiceModuleInstance() {
    let managedData = {};
    let timerProc = null;
    let recentEvents = new Map(); // Smart deduplication
    const EVENT_DEDUP_TIME = 3000;

    // Fetch managed data
    await fetchFreshManagedData();

    // Initialize with defaults if no managed data
    if (managedData.timeAdditions) {
      // Update bindables from managed data
      window.widget.bindableData.setValue({key: "subathon_subAddition", value: managedData.timeAdditions.sub[1]});
      window.widget.bindableData.setValue({key: "subathon_subT1Addition", value: managedData.timeAdditions.t1[1]});
      window.widget.bindableData.setValue({key: "subathon_subT2Addition", value: managedData.timeAdditions.t2[1]});
      window.widget.bindableData.setValue({key: "subathon_subT3Addition", value: managedData.timeAdditions.t3[1]});
      window.widget.bindableData.setValue({key: "subathon_tipAddition", value: managedData.timeAdditions.tip[1]});
      window.widget.bindableData.setValue({key: "subathon_cheerAddition", value: managedData.timeAdditions.cheer[1]});
      window.widget.bindableData.setValue({key: "subathon_followAddition", value: managedData.timeAdditions.follow[1]});
      window.widget.bindableData.setValue({key: "subathon_endMessage", value: managedData.messages.endMessage});
      window.widget.bindableData.setValue({key: "subathon_pauseMessage", value: managedData.messages.pauseMessage});

      window.widget.events.on('managedDataChanged', handle_managedDataChanged);
      
      if (window.widget.persistentStorage.getValue({ key: "state" }) == "play") {
        setTimer();
      } else {
        updateTimer();
      }
    } else {
      // Default configuration
      managedData = {
        "targetDuration": 6 * 3600, // 6 hours
        "timeAdditions": {
          "t1": [true, 180], // 3 minutes in seconds
          "t2": [true, 180],
          "t3": [true, 180], 
          "sub": [true, 180],
          "tip": [true, 300], // 5 minutes
          "cheer": [true, 300],
          "follow": [true, 30]
        },
        "maxDuration": -1,
        "commands": { 
          "pause": "!subpause", 
          "resume": "!subresume", 
          "addTime": "!subaddtime",
          "start": "!substart",
          "stop": "!substop"
        },
        "messages": {
          "pauseMessage": "Paused...",
          "endMessage": "Time's Up!"
        }
      };

      window.widget.events.on('managedDataChanged', handle_managedDataChanged);
      window.widget.persistentStorage.requestSetValue({ key: "pauseDuration", value: 0, requestKey: Date.now().toString() });
      window.widget.persistentStorage.requestSetValue({ key: "state", value: "stop", requestKey: Date.now().toString() });
      window.widget.persistentStorage.requestSetValue({ key: "targetDate", value: Date.now(), requestKey: Date.now().toString() });
      
      window.widget.events.on("previewModeChanged", function(previewMode) {
        if (previewMode == "static" || previewMode == "demo") {
          demoMode = true;
          setTimer();
        }
      });
    }

    // Smart deduplication function
    function isDuplicateEvent(eventSignature) {
      const now = Date.now();
      if (recentEvents.has(eventSignature)) {
        const lastTime = recentEvents.get(eventSignature);
        if (now - lastTime < EVENT_DEDUP_TIME) {
          console.log(`🚫 DUPLICATE BLOCKED: ${eventSignature}`);
          return true;
        }
      }
      recentEvents.set(eventSignature, now);
      
      // Clean old entries
      for (const [key, time] of recentEvents.entries()) {
        if (now - time > EVENT_DEDUP_TIME) {
          recentEvents.delete(key);
        }
      }
      return false;
    }

    // Event handlers
    async function handle_managedDataChanged() {
      demoMode = false;
      await fetchFreshManagedData();
      
      // Update bindables
      window.widget.bindableData.setValue({key: "subathon_subAddition", value: managedData.timeAdditions.sub[1]});
      window.widget.bindableData.setValue({key: "subathon_subT1Addition", value: managedData.timeAdditions.t1[1]});
      window.widget.bindableData.setValue({key: "subathon_subT2Addition", value: managedData.timeAdditions.t2[1]});
      window.widget.bindableData.setValue({key: "subathon_subT3Addition", value: managedData.timeAdditions.t3[1]});
      window.widget.bindableData.setValue({key: "subathon_tipAddition", value: managedData.timeAdditions.tip[1]});
      window.widget.bindableData.setValue({key: "subathon_cheerAddition", value: managedData.timeAdditions.cheer[1]});
      window.widget.bindableData.setValue({key: "subathon_followAddition", value: managedData.timeAdditions.follow[1]});
      
      updateTimer();
    }

    async function handle_widgetEventReceived({ widgetEvent }) {
      switch (widgetEvent.type) {
        case "state":
          switch(widgetEvent.value) {
            case "pause":
              window.widget.persistentStorage.requestSetValue({ 
                key: "pauseDuration", 
                value: (window.widget.persistentStorage.getValue({ key: "targetDate" }) - Date.now()) / 1000, 
                requestKey: Date.now().toString() 
              });
              break;
            case "play":
              if (window.widget.persistentStorage.getValue({ key: "pauseDuration" }) == 0) {
                window.widget.persistentStorage.requestSetValue({ 
                  key: "targetDate", 
                  value: Date.now() + Number(managedData.targetDuration) * 1000, 
                  requestKey: Date.now().toString() 
                });
              } else {
                window.widget.persistentStorage.requestSetValue({ 
                  key: "targetDate", 
                  value: Date.now() + Number(window.widget.persistentStorage.getValue({ key: "pauseDuration" })) * 1000, 
                  requestKey: Date.now().toString() 
                });
                window.widget.persistentStorage.requestSetValue({ 
                  key: "pauseDuration", 
                  value: 0, 
                  requestKey: Date.now().toString() 
                });
              }
              break;
            case "stop":
              break;
          }
          window.widget.persistentStorage.requestSetValue({ 
            key: "state", 
            value: widgetEvent.value, 
            requestKey: Date.now().toString() 
          });
          break;
        case "reset":
          window.widget.persistentStorage.requestSetValue({ key: "pauseDuration", value: 0, requestKey: Date.now().toString() });
          window.widget.persistentStorage.requestSetValue({ key: "state", value: "stop", requestKey: Date.now().toString() });
          break;
      }
    }

    window.widget.events.on("widgetEventReceived", handle_widgetEventReceived);

    // Fetch managed data
    async function fetchFreshManagedData() {
      managedData = await window.widget.api.fetchManagedData();
    }

    // Chat commands - with smart deduplication
    async function handle_chatEvents({ chatMessage }) {
      const [command] = chatMessage.textMessageDetails.message.split(' ');
      
      switch (command) {
        case managedData.commands.addTime:
          let str = chatMessage.textMessageDetails.message.split(' ')[1];
          if (isInt(str)) addTime(parseInt(str, 10));
          break;
        case managedData.commands.pause:
          if (window.widget.persistentStorage.getValue({ key: "state" }) != "play") return;
          window.widget.persistentStorage.requestSetValue({
            key: "state",
            value: "pause",
            requestKey: Date.now().toString()
          });
          let pauseDuration = (window.widget.persistentStorage.getValue({ key: "targetDate" }) - Date.now()) / 1000;
          window.widget.persistentStorage.requestSetValue({
            key: "pauseDuration",
            value: pauseDuration,
            requestKey: Date.now().toString()
          });
          removeTimer();
          break;
        case managedData.commands.resume:
          if (window.widget.persistentStorage.getValue({ key: "state" }) != "pause") return;
          window.widget.persistentStorage.requestSetValue({
            key: "targetDate",
            value: Date.now() + Number(window.widget.persistentStorage.getValue({ key: "pauseDuration" })) * 1000,
            requestKey: Date.now().toString()
          });
          window.widget.persistentStorage.requestSetValue({
            key: "state", 
            value: "play",
            requestKey: Date.now().toString()
          });
          window.widget.persistentStorage.requestSetValue({
            key: "pauseDuration",
            value: 0,
            requestKey: Date.now().toString()
          });
          break;
        case managedData.commands.start:
          window.widget.persistentStorage.requestSetValue({
            key: "state",
            value: "play", 
            requestKey: Date.now().toString()
          });
          break;
        case managedData.commands.stop:
          window.widget.persistentStorage.requestSetValue({
            key: "state",
            value: "stop",
            requestKey: Date.now().toString()
          });
          break;
      }
    }

    window.widget.events.on('chatEventReceived', handle_chatEvents);

    // Activity handling with SMART DEDUPLICATION
    async function handle_activityReceived({ activity }) {
      if (activity.isMock) return;
      if (window.widget.persistentStorage.getValue({ key: "state" }) != "play") return;

      const username = activity.data.username || activity.data.displayName || 'unknown';
      let str = "";

      switch (activity.type) {
        case 'subscriber':
          if (activity.bulkGifted) return; // Prevent duplicate counting

          const isGift = !!(activity.data.gifted || activity.data.isGift);
          const amount = activity.data.amount || activity.data.count || 1;
          const tier = activity.data.tier === "3000" ? 3 : activity.data.tier === "2000" ? 2 : 1;
          
          // Smart deduplication signature
          const subSignature = `${username.toLowerCase()}_sub_${tier}_${amount}_${isGift}`;
          if (isDuplicateEvent(subSignature)) return;

          switch (activity.data.tier) {
            case "1000":
              str = managedData.timeAdditions.t1[1];
              if (isInt(str) && managedData.timeAdditions.t1[0]) {
                addTime(parseInt(str, 10) * amount);
                window.widget.bindableData.setValue({key: "subathon_subT1Addition", value: parseInt(str, 10) * amount});
              }
              break;
            case "2000":
              str = managedData.timeAdditions.t2[1];
              if (isInt(str) && managedData.timeAdditions.t2[0]) {
                addTime(parseInt(str, 10) * amount);
                window.widget.bindableData.setValue({key: "subathon_subT2Addition", value: parseInt(str, 10) * amount});
              }
              break;
            case "3000":
              str = managedData.timeAdditions.t3[1];
              if (isInt(str) && managedData.timeAdditions.t3[0]) {
                addTime(parseInt(str, 10) * amount);
                window.widget.bindableData.setValue({key: "subathon_subT3Addition", value: parseInt(str, 10) * amount});
              }
              break;
          }
          console.log(`✅ SUB: T${tier} ${isGift ? 'gift' : 'sub'} x${amount} from ${username}`);
          break;

        case 'tip':
          const tipSignature = `${username.toLowerCase()}_tip_${activity.data.amount}`;
          if (isDuplicateEvent(tipSignature)) return;

          str = managedData.timeAdditions.tip[1];
          var tipAmount = Math.floor(parseInt(str, 10) * activity.data.amount);
          window.widget.bindableData.setValue({key: "subathon_tipAddition", value: tipAmount});
          if (isInt(str) && managedData.timeAdditions.tip[0]) addTime(tipAmount);
          console.log(`✅ TIP: $${activity.data.amount} from ${username}`);
          break;

        case 'follow':
          const followSignature = `${username.toLowerCase()}_follow`;
          if (isDuplicateEvent(followSignature)) return;

          str = managedData.timeAdditions.follow[1];
          if (isInt(str) && managedData.timeAdditions.follow[0]) {
            addTime(parseInt(str, 10));
            window.widget.bindableData.setValue({key: "subathon_followAddition", value: parseInt(str, 10)});
          }
          console.log(`✅ FOLLOW: from ${username}`);
          break;

        case 'cheer':
          const cheerSignature = `${username.toLowerCase()}_cheer_${activity.data.amount}`;
          if (isDuplicateEvent(cheerSignature)) return;

          str = managedData.timeAdditions.cheer[1];
          var cheerAmount = Math.floor(parseInt(str, 10) * activity.data.amount / 500);
          window.widget.bindableData.setValue({key: "subathon_cheerAddition", value: cheerAmount});
          if (isInt(str) && managedData.timeAdditions.cheer[0]) addTime(cheerAmount);
          console.log(`✅ CHEER: ${activity.data.amount} bits from ${username}`);
          break;
      }
    }

    window.widget.events.on('activityReceived', handle_activityReceived);

    // Storage change handler
    function handle_persistentStorageVariableValueChanged(keyvaluepair) {
      switch(keyvaluepair.key) {
        case "state":
          if (keyvaluepair.value == "play") {
            setTimer();
          } else {
            if (!demoMode) {
              removeTimer();
            }
          }
          break;
      }
      updateTimer();
    }

    window.widget.events.on('persistentStorageVariableValueChanged', handle_persistentStorageVariableValueChanged);

    // Add time function
    async function addTime(sec) {
      window.widget.persistentStorage.requestSetValue({
        key: "targetDate",
        value: Number(window.widget.persistentStorage.getValue({ key: "targetDate" })) + sec * 1000,
        requestKey: Date.now().toString()
      });
    }

    // Timer functions - SIMPLIFIED
    function setTimer() {
      clearInterval(timerProc);
      timerProc = setInterval(function() {
        updateTimer();
      }, 1000);
    }

    function removeTimer() {
      clearInterval(timerProc);
    }

    function updateTimer() {
      // Update DOM elements
      updateTimerDOM();

      // Demo mode
      if ((window.widget.previewMode == "static" || window.widget.previewMode == "demo") && demoMode) {
        window.widget.bindableData.setValue({ key: "subathon_timeleft", value: sec2formatTime(demoDuration) });
        demoDuration = demoDuration - 1;
        return;
      }

      // Update bindables based on state
      switch (window.widget.persistentStorage.getValue({ key: "state" })) {
        case "play":
          window.widget.bindableData.setValue({ key: "subathon_timeleft", value: getFormattedTimerLeft() });
          if (window.widget.persistentStorage.getValue({ key: "targetDate" }) - Date.now() <= 0) {
            window.widget.bindableData.setValue({key: "subathon_message", value: managedData.messages.endMessage});
          } else {
            window.widget.bindableData.setValue({key: "subathon_message", value: ""});
          }
          break;
        case "pause":
          if (window.widget.persistentStorage.getValue({ key: "pauseDuration" }) != 0) {
            window.widget.bindableData.setValue({ key: "subathon_timeleft", value: sec2formatTime(window.widget.persistentStorage.getValue({ key: "pauseDuration" })) });
            window.widget.bindableData.setValue({key: "subathon_message", value: managedData.messages.pauseMessage});
          }
          break;
        case "stop":
          window.widget.bindableData.setValue({ key: "subathon_timeleft", value: sec2formatTime(managedData.targetDuration) });
          window.widget.bindableData.setValue({key: "subathon_message", value: ""});
          break;
      }
    }

    // Update DOM elements (your original timer display)
    function updateTimerDOM() {
      const timeStr = window.widget.bindableData.getValue({ key: "subathon_timeleft" }) || "06:00:00";
      const parts = timeStr.split(':');
      
      const hoursEl = document.getElementById('hours');
      const minutesEl = document.getElementById('minutes'); 
      const secondsEl = document.getElementById('seconds');
      const statusEl = document.getElementById('status-message');

      if (hoursEl) hoursEl.textContent = parts[0] || '00';
      if (minutesEl) minutesEl.textContent = parts[1] || '00';
      if (secondsEl) secondsEl.textContent = parts[2] || '00';
      
      const status = window.widget.persistentStorage.getValue({ key: "state" });
      if (statusEl) {
        statusEl.textContent = status === 'play' ? '' : 
                              status === 'pause' ? 'PAUSED' : 
                              status === 'stop' ? 'STOPPED' : '';
      }
    }

    return {
      async dispose() {
        window.widget.events.off('chatEventReceived', handle_chatEvents);
        window.widget.events.off('activityReceived', handle_activityReceived);
        window.widget.events.off('persistentStorageVariableValueChanged', handle_persistentStorageVariableValueChanged);
        window.widget.events.off('managedDataChanged', handle_managedDataChanged);
        window.widget.events.off("widgetEventReceived", handle_widgetEventReceived);
        window.widget.events.off("previewModeChanged", setTimer);
        removeTimer();
      }
    };
  },
});

// Helper functions
function getFormattedTimerLeft() {
  var currentDuration = Math.max(0, window.widget.persistentStorage.getValue({ key: "targetDate" }) - Date.now());
  return sec2formatTime(currentDuration / 1000);
}

function sec2formatTime(num) {
  return padTo2Digits(Math.floor(num / 3600)) + ":" + padTo2Digits(Math.floor((num % 3600) / 60)) + ":" + padTo2Digits(Math.floor(num % 60));
}

function padTo2Digits(num) {
  return num.toString().padStart(2, '0');
}

function isInt(str) {
  var parsed = parseInt(str, 10);
  return (String(parsed) == str);
}

console.log("✅ ZK Subathon Timer Element SDK v1.0 by martinricard - Loaded!");
console.log("📦 Repository: https://github.com/martinricard/zk-subathon-widget");