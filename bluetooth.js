/**
 * bluetooth.js
 * Web Bluetooth manager for body scale (weight + body fat)
 */

function isTestMode() {
  return window.__TEST_MODE__ === true;
}

class BluetoothManager {
  constructor() {
    this.device = null;
    this.server = null;
    this.isConnected = false;

    this.weightChar = null;
    this.bodyChar = null;

    /**
     * 回调：
     * onWeightUpdate({ weight: number, bodyFat?: number })
     */
    this.onWeightUpdate = null;
  }

  isSupported() {
    return !!navigator.bluetooth;
  }

  /* ------------------ 连接设备 ------------------ */
  async connect() {
    if (!this.isSupported()) {
      throw new Error("浏览器不支持 Web Bluetooth API");
    }

    try {
      this.device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          // 标准服务
          '0000181d-0000-1000-8000-00805f9b34fb', // Weight Scale
          '0000181b-0000-1000-8000-00805f9b34fb', // Body Composition
          '0000180f-0000-1000-8000-00805f9b34fb', // Battery
          '0000180a-0000-1000-8000-00805f9b34fb'  // Device Info
        ]
      });

      this.device.addEventListener(
        "gattserverdisconnected",
        this.handleDisconnect.bind(this)
      );

      this.server = await this.device.gatt.connect();
      this.isConnected = true;

      /* -------- 打印所有服务，方便调试 -------- */
      const services = await this.server.getPrimaryServices();
      console.log("🔍 GATT Services:");
      services.forEach(s => console.log("  -", s.uuid));

      /* -------- Weight Scale (181D) -------- */
      await this.trySetupWeightService();

      /* -------- Body Composition (181B) -------- */
      await this.trySetupBodyCompositionService();

    } catch (err) {
      console.error("蓝牙连接失败:", err);
      throw err;
    }
  }

  /* ------------------ 体重服务 ------------------ */
  async trySetupWeightService() {
    try {
      const service = await this.server.getPrimaryService(
        '0000181d-0000-1000-8000-00805f9b34fb'
      );

      const char = await service.getCharacteristic(
        '00002a9d-0000-1000-8000-00805f9b34fb'
      );

      await char.startNotifications();
      char.addEventListener(
        "characteristicvaluechanged",
        this.handleWeightData.bind(this)
      );

      this.weightChar = char;
      console.log("✅ Weight Scale service connected");

    } catch {
      console.warn("⚠️ Weight Scale service not available");
    }
  }

  /* ------------------ 体脂服务 ------------------ */
  async trySetupBodyCompositionService() {
    try {
      const service = await this.server.getPrimaryService(
        '0000181b-0000-1000-8000-00805f9b34fb'
      );

      const char = await service.getCharacteristic(
        '00002a9c-0000-1000-8000-00805f9b34fb'
      );

      await char.startNotifications();
      char.addEventListener(
        "characteristicvaluechanged",
        this.handleBodyCompositionData.bind(this)
      );

      this.bodyChar = char;
      console.log("✅ Body Composition service connected");

    } catch {
      console.warn("⚠️ Body Composition service not available (秤可能不支持标准体脂 BLE)");
    }
  }

  /* ------------------ 数据处理 ------------------ */
  handleWeightData(event) {
    const value = event.target.value;
    if (!value) return;

    console.log("📦 Weight raw:", Array.from(new Uint8Array(value.buffer)));

    const result = this.parseWeightScale(value);
    if (result && this.onWeightUpdate) {
      this.onWeightUpdate(result);
    }
  }

  handleBodyCompositionData(event) {
    const value = event.target.value;
    if (!value) return;

    console.log("📦 Body raw:", Array.from(new Uint8Array(value.buffer)));

    const result = this.parseBodyComposition(value);
    if (result && this.onWeightUpdate) {
      this.onWeightUpdate(result);
    }
  }

  /* ------------------ 解析函数 ------------------ */

  // Weight Scale (0x2A9D)
  parseWeightScale(data) {
    try {
      const dv = new DataView(data.buffer);
      const flags = dv.getUint16(0, true);

      let offset = 2;

      // 体重（kg，0.005kg）
      const weightRaw = dv.getUint16(offset, true);
      const weight = weightRaw * 0.005;

      return {
        weight: Math.round(weight * 10) / 10
      };

    } catch (e) {
      console.error("解析体重失败:", e);
      return null;
    }
  }

  // Body Composition (0x2A9C)
  parseBodyComposition(data) {
    try {
      const dv = new DataView(data.buffer);
      const flags = dv.getUint16(0, true);

      let offset = 2;

      // 标准体脂字段（0.1%）
      const bodyFatRaw = dv.getUint16(offset, true);
      const bodyFat = bodyFatRaw / 10;
      offset += 2;

      // 体重（kg，0.005kg）
      const weightRaw = dv.getUint16(offset, true);
      const weight = weightRaw * 0.005;

      return {
        weight: Math.round(weight * 10) / 10,
        bodyFat: Math.round(bodyFat * 10) / 10
      };

    } catch (e) {
      console.error("解析体脂失败:", e);
      return null;
    }
  }

  /* ------------------ 断开处理 ------------------ */
  handleDisconnect() {
    console.warn("🔌 蓝牙设备已断开");
    this.isConnected = false;
    this.device = null;
    this.server = null;
    this.weightChar = null;
    this.bodyChar = null;
  }

  disconnect() {
    if (this.device && this.device.gatt.connected) {
      this.device.gatt.disconnect();
    }
    this.handleDisconnect();
  }
}
