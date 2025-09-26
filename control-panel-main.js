// ZK Subathon Timer Control Panel - martinricard Edition - Simplified
// Repository: https://github.com/martinricard/zk-subathon-widget

window.controlPanel.registerControlPanelProvider({
  async getControlPanelData() {
    return {
      targetDuration: 6 * 3600,
      timeAdditions: {
        t1: [true, 180],
        t2: [true, 180], 
        t3: [true, 180],
        sub: [true, 180],
        tip: [true, 300],
        cheer: [true, 300],
        follow: [true, 30]
      },
      maxDuration: -1,
      commands: {
        pause: "!subpause",
        resume: "!subresume", 
        addTime: "!subaddtime",
        start: "!substart",
        stop: "!substop"
      },
      messages: {
        pauseMessage: "Paused...",
        endMessage: "Time's Up!"
      },
      author: "martinricard",
      repository: "https://github.com/martinricard/zk-subathon-widget"
    };
  },

  async createServiceModuleInstance({ managedData, setManagedData }) {
    console.log("🎛️ ZK Subathon Timer Control Panel by martinricard - Ready!");

    // Simple control functions
    window.startTimer = function() {
      console.log("Starting timer...");
    };

    window.pauseTimer = function() {
      console.log("Pausing timer...");
    };

    window.stopTimer = function() {
      console.log("Stopping timer...");
    };

    return {
      async dispose() {
        console.log("Control Panel disposed");
      }
    };
  }
});