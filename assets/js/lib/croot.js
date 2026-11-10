/**
 * croot.js - Modular Vanilla JS DOM & HTTP Utility Library
 * Digunakan oleh ekosistem CallTag Indonesia (calltag.github.io)
 * Menyediakan fungsi standar manipulasi DOM, event binding, dan HTTP Fetch JSON.
 */

export function getElement(idOrSelector) {
  if (!idOrSelector) return null;
  if (typeof idOrSelector !== "string") return idOrSelector;
  return document.getElementById(idOrSelector) || document.querySelector(idOrSelector);
}

export function setInner(id, content) {
  const el = getElement(id);
  if (el) {
    el.innerHTML = content;
  }
}

export function setText(id, text) {
  const el = getElement(id);
  if (el) {
    el.textContent = text;
  }
}

export function getValue(id) {
  const el = getElement(id);
  return el ? el.value : "";
}

export function setValue(id, value) {
  const el = getElement(id);
  if (el) {
    el.value = value;
  }
}

export function onClick(id, callback) {
  const el = getElement(id);
  if (el) {
    el.addEventListener("click", callback);
  }
}

export function onInput(id, callback) {
  const el = getElement(id);
  if (el) {
    el.addEventListener("input", callback);
  }
}

export function onChange(id, callback) {
  const el = getElement(id);
  if (el) {
    el.addEventListener("change", callback);
  }
}

export function addClass(id, className) {
  const el = getElement(id);
  if (el) {
    el.classList.add(className);
  }
}

export function removeClass(id, className) {
  const el = getElement(id);
  if (el) {
    el.classList.remove(className);
  }
}

export function show(id) {
  const el = getElement(id);
  if (el) {
    el.hidden = false;
    el.classList.remove("is-hidden");
  }
}

export function hide(id) {
  const el = getElement(id);
  if (el) {
    el.hidden = true;
    el.classList.add("is-hidden");
  }
}

export function escapeHTML(raw) {
  if (raw === null || raw === undefined) return "";
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * getJSON - Melakukan HTTP GET request dan memanggil callback atau mengembalikan Promise
 * Mendukung gaya callback croot.js klasik: getJSON(url, headerName, headerValue, callbackFunction)
 * maupun async/await modern: await getJSON(url, options)
 */
export async function getJSON(targetUrl, headerNameOrOptions = null, headerValue = null, callbackFunction = null) {
  const headers = {
    Accept: "application/json",
  };
  let timeoutMs = 4500;
  let onSuccess = null;

  if (typeof headerNameOrOptions === "function") {
    onSuccess = headerNameOrOptions;
  } else if (typeof headerNameOrOptions === "string" && headerNameOrOptions.length > 0) {
    headers[headerNameOrOptions] = headerValue;
    if (typeof callbackFunction === "function") {
      onSuccess = callbackFunction;
    }
  } else if (headerNameOrOptions && typeof headerNameOrOptions === "object") {
    if (headerNameOrOptions.headers) {
      Object.assign(headers, headerNameOrOptions.headers);
    }
    if (typeof headerNameOrOptions.timeoutMs === "number") {
      timeoutMs = headerNameOrOptions.timeoutMs;
    }
    if (typeof headerValue === "function") {
      onSuccess = headerValue;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : { status: response.status, message: await response.text() };

    const result = {
      ok: response.ok,
      status: response.status,
      data,
    };

    if (onSuccess) {
      onSuccess(result);
    }
    return result;
  } catch (error) {
    clearTimeout(timer);
    const errResult = {
      ok: false,
      status: 0,
      error: error.name === "AbortError" ? "Request timeout" : error.message,
      data: null,
    };
    if (onSuccess) {
      onSuccess(errResult);
    }
    return errResult;
  }
}

/**
 * postJSON - Melakukan HTTP POST dengan payload JSON menggunakan standar croot.js
 */
export async function postJSON(targetUrl, dataJson, headerNameOrOptions = null, headerValue = null, callbackFunction = null) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  let timeoutMs = 6000;
  let onSuccess = null;

  if (typeof headerNameOrOptions === "function") {
    onSuccess = headerNameOrOptions;
  } else if (typeof headerNameOrOptions === "string" && headerNameOrOptions.length > 0) {
    headers[headerNameOrOptions] = headerValue;
    if (typeof callbackFunction === "function") {
      onSuccess = callbackFunction;
    }
  } else if (headerNameOrOptions && typeof headerNameOrOptions === "object") {
    if (headerNameOrOptions.headers) {
      Object.assign(headers, headerNameOrOptions.headers);
    }
    if (typeof headerNameOrOptions.timeoutMs === "number") {
      timeoutMs = headerNameOrOptions.timeoutMs;
    }
    if (typeof headerValue === "function") {
      onSuccess = headerValue;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(dataJson),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : { status: response.status, message: await response.text() };

    const result = {
      ok: response.ok,
      status: response.status,
      data,
    };

    if (onSuccess) {
      onSuccess(result);
    }
    return result;
  } catch (error) {
    clearTimeout(timer);
    const errResult = {
      ok: false,
      status: 0,
      error: error.name === "AbortError" ? "Request timeout" : error.message,
      data: null,
    };
    if (onSuccess) {
      onSuccess(errResult);
    }
    return errResult;
  }
}

