/**
 * Liquid Ocean 扩展 popup —— 只处理扩展本地偏好与站点授权。
 * 不读取页面数据、不发网络请求。
 */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);

  /** 保存偏好到 chrome.storage.local（仅本机，扩展内部存储）。 */
  function savePrefs() {
    const prefs = {
      glass: $("glassTinted").checked ? "tinted" : $("glassClear").checked ? "clear" : "balanced",
      motion: !$("motionOff").checked,
      contrast: $("contrast").checked
    };
    chrome.storage.local.set({ prefs });
    refreshState();
  }

  function bindSwitch(id) {
    $(id).addEventListener("change", savePrefs);
  }

  function renderList(origins) {
    const list = $("list");
    list.textContent = "";
    if (!origins.length) {
      const empty = document.createElement("span");
      empty.className = "empty";
      empty.textContent = "尚未启用任何站点";
      list.appendChild(empty);
      return;
    }
    for (const pattern of origins) {
      const row = document.createElement("div");
      row.className = "site";
      const name = document.createElement("span");
      name.textContent = pattern.replace(/\*$/, "");
      name.title = pattern;
      const off = document.createElement("button");
      off.className = "ghost";
      off.textContent = "停用";
      off.addEventListener("click", () => {
        chrome.runtime.sendMessage({ type: "LS_DISABLE", pattern }, refreshState);
      });
      row.append(name, off);
      list.appendChild(row);
    }
  }

  function refreshState() {
    chrome.storage.local.get("prefs").then(({ prefs = {} }) => {
      $("glassClear").checked = prefs.glass === "clear";
      $("glassTinted").checked = prefs.glass === "tinted";
      $("motionOff").checked = prefs.motion === false;
      $("contrast").checked = !!prefs.contrast;
    });
    chrome.runtime.sendMessage({ type: "LS_GET_STATE" }, (res) => {
      if (res && res.ok) renderList(res.origins);
    });
  }

  bindSwitch("glassClear");
  bindSwitch("glassTinted");
  bindSwitch("motionOff");
  bindSwitch("contrast");

  $("enable").addEventListener("click", () => {
    const origin = $("origin").value.trim();
    if (!origin) return;
    $("enable").disabled = true;
    chrome.runtime.sendMessage({ type: "LS_ENABLE", origin }, (res) => {
      $("enable").disabled = false;
      if (res && res.ok) {
        $("origin").value = "";
        refreshState();
      } else {
        window.alert("启用失败：" + ((res && res.error) || "未知错误"));
      }
    });
  });

  refreshState();
})();
