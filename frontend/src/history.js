const STORE = "turns"
let database

function openHistory() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("ortho-question-history", 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" })
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }).catch((error) => {
      database = undefined
      throw error
    })
  }
  return database
}

export async function loadHistory() {
  const db = await openHistory()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveHistoryTurn(turn) {
  const db = await openHistory()
  return new Promise((resolve, reject) => {
    // A turn has its own record so independent tabs cannot overwrite the whole history.
    const transaction = db.transaction(STORE, "readwrite")
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
    transaction.objectStore(STORE).put(turn)
  })
}
