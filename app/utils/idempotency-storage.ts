import type {
  IdempotencyRecord,
  IdempotencyStorage,
  StoredIdempotencyRecord,
} from '~/utils/idempotency'
import {
  IdempotencyRegistry,
  MemoryIdempotencyStorage,
} from '~/utils/idempotency'

const databaseName = 'storefront-idempotency'
const storeName = 'records'

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'))
  })
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)

    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName)
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB failed'))
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB aborted'))
  })
}

class IndexedDbIdempotencyStorage implements IdempotencyStorage {
  private database: Promise<IDBDatabase> | null = null

  private open(): Promise<IDBDatabase> {
    this.database ??= openDatabase()
    return this.database
  }

  async get(storageKey: string): Promise<IdempotencyRecord | null> {
    const database = await this.open()
    const transaction = database.transaction(storeName, 'readonly')
    const request = transaction.objectStore(storeName).get(storageKey)
    const record = await requestResult<IdempotencyRecord | undefined>(request)
    return record ?? null
  }

  async put(storageKey: string, record: IdempotencyRecord): Promise<void> {
    const database = await this.open()
    const transaction = database.transaction(storeName, 'readwrite')
    transaction.objectStore(storeName).put(record, storageKey)
    await transactionDone(transaction)
  }

  async delete(storageKey: string): Promise<void> {
    const database = await this.open()
    const transaction = database.transaction(storeName, 'readwrite')
    transaction.objectStore(storeName).delete(storageKey)
    await transactionDone(transaction)
  }

  async entries(): Promise<StoredIdempotencyRecord[]> {
    const database = await this.open()
    const transaction = database.transaction(storeName, 'readonly')
    const store = transaction.objectStore(storeName)
    const request = store.openCursor()
    const records: StoredIdempotencyRecord[] = []

    await new Promise<void>((resolve, reject) => {
      request.onsuccess = () => {
        const cursor = request.result
        if (!cursor) {
          resolve()
          return
        }

        records.push({
          storageKey: String(cursor.key),
          ...(cursor.value as IdempotencyRecord),
        })
        cursor.continue()
      }

      request.onerror = () =>
        reject(request.error ?? new Error('IndexedDB failed'))
    })

    return records
  }
}

export function createIdempotencyStorage(): IdempotencyStorage {
  if (typeof indexedDB === 'undefined') return new MemoryIdempotencyStorage()
  return new IndexedDbIdempotencyStorage()
}

let storage: IdempotencyStorage | null = null
let registry: IdempotencyRegistry | null = null

export function useIdempotencyRegistry(): IdempotencyRegistry {
  storage ??= createIdempotencyStorage()
  registry ??= new IdempotencyRegistry(storage)
  return registry
}
