type PickerSettings = { token: string; developerKey: string; appId: string }
type PickerResult = { action: string; docs?: { id: string }[] }
type PickerView = { setMode: (mode: string) => PickerView }
type PickerBuilder = {
  addView: (view: PickerView) => PickerBuilder
  setDeveloperKey: (key: string) => PickerBuilder
  setAppId: (id: string) => PickerBuilder
  setOAuthToken: (token: string) => PickerBuilder
  setTitle: (title: string) => PickerBuilder
  setCallback: (callback: (result: PickerResult) => void) => PickerBuilder
  build: () => { setVisible: (visible: boolean) => void }
}
type GooglePicker = {
  PickerBuilder: new () => PickerBuilder
  DocsView: new () => PickerView
  DocsViewMode: { LIST: string }
  Action: { PICKED: string; CANCEL: string }
}
type PickerWindow = Window & {
  gapi?: { load: (module: string, config: { callback: () => void; onerror: () => void; timeout: number; ontimeout: () => void }) => void }
  google?: { picker?: GooglePicker }
}

let pickerLoading: Promise<GooglePicker> | undefined

function loadPicker() {
  const browser = window as PickerWindow
  if (browser.google?.picker) return Promise.resolve(browser.google.picker)
  if (pickerLoading) return pickerLoading
  pickerLoading = new Promise<GooglePicker>((resolve, reject) => {
    const fail = () => reject(new Error("Couldn’t open Google Drive. Try again."))
    const load = () => {
      if (!browser.gapi) return fail()
      browser.gapi.load("picker", {
        callback: () => browser.google?.picker ? resolve(browser.google.picker) : fail(),
        onerror: fail, timeout: 12_000, ontimeout: fail,
      })
    }
    if (browser.gapi) return load()
    const script = document.createElement("script")
    const timer = window.setTimeout(() => { script.remove(); fail() }, 12_000)
    script.src = "https://apis.google.com/js/api.js"
    script.async = true
    script.onload = () => { window.clearTimeout(timer); load() }
    script.onerror = () => { window.clearTimeout(timer); script.remove(); fail() }
    document.head.appendChild(script)
  }).catch((error) => {
    pickerLoading = undefined
    throw error
  })
  return pickerLoading
}

export async function pickDriveFile({ developerKey, appId, token }: PickerSettings) {
  const picker = await loadPicker()
  return new Promise<string | null>((resolve) => {
    new picker.PickerBuilder()
      .addView(new picker.DocsView().setMode(picker.DocsViewMode.LIST))
      .setDeveloperKey(developerKey)
      .setAppId(appId)
      .setOAuthToken(token)
      .setTitle("Choose a file to import into company Documents")
      .setCallback((result) => {
        if (result.action === picker.Action.PICKED) resolve(result.docs?.[0]?.id ?? null)
        if (result.action === picker.Action.CANCEL) resolve(null)
      })
      .build()
      .setVisible(true)
  })
}

const EXPORT_TYPES: Record<string, { mime: string; extension: string }> = {
  "application/vnd.google-apps.document": { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", extension: "docx" },
  "application/vnd.google-apps.spreadsheet": { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension: "xlsx" },
  "application/vnd.google-apps.presentation": { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", extension: "pptx" },
  "application/vnd.google-apps.drawing": { mime: "application/pdf", extension: "pdf" },
}

export async function downloadDriveFile(id: string, token: string, maxBytes: number) {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`
  const headers = { Authorization: `Bearer ${token}` }
  const metadata = await fetch(`${url}?fields=name,mimeType,size&supportsAllDrives=true`, { headers })
  if (!metadata.ok) throw new Error("Couldn’t read that file from Google Drive.")
  const file = await metadata.json() as { name: string; mimeType: string; size?: string }
  if (Number(file.size) > maxBytes) throw new Error("The file is larger than 20 MB.")
  const format = EXPORT_TYPES[file.mimeType]
  if (!format && file.mimeType.startsWith("application/vnd.google-apps.")) {
    throw new Error("Choose a file Google Drive can download.")
  }
  const response = await fetch(format ? `${url}/export?mimeType=${encodeURIComponent(format.mime)}` : `${url}?alt=media&supportsAllDrives=true`, { headers })
  if (!response.ok) throw new Error("Couldn’t download that file from Google Drive.")
  if (Number(response.headers.get("content-length")) > maxBytes) throw new Error("The file is larger than 20 MB.")
  const blob = await response.blob()
  if (blob.size > maxBytes) throw new Error("The file is larger than 20 MB.")
  const filename = file.name.replace(/[\\/]/g, "_")
  return new File([blob], format ? `${filename}.${format.extension}` : filename, { type: format?.mime || file.mimeType })
}
