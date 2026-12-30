import { useCallback, useEffect, useRef, useState } from 'react';
import { getSessionPassword } from '../lib/auth';
import { fetchCloudBooks, saveCloudBooks } from '../lib/cloud';
import type {
  ChallanLine,
  DeliveryChallan,
  ErpDb,
  Item,
  MoneyEntry,
  MonthPeriod,
  Party,
  PaymentMode,
  PurchaseEntry,
  PurchaseLine,
  SaleInvoice,
  SaleLine,
  SalesInfo,
  TransportDetails,
} from '../lib/erp';
import {
  EMPTY_TRANSPORT,
  computePurchaseTotals,
  createSeedDb,
  emptyDb,
  loadDb,
  nextChallanNo,
  nextEntryNo,
  nextPurchaseNo,
  nextSaleNo,
  parseDbJson,
  saveDb,
  uid,
} from '../lib/erp';
import { computeTotals, round2 } from '../lib/invoice';

export type PartyInput = Omit<Party, 'id' | 'createdAt'>;
export type ItemInput = Omit<Item, 'id' | 'createdAt'>;

export interface SaleInput {
  date: string;
  partyId: string;
  lines: SaleLine[];
  transport: TransportDetails;
  notes: string;
  salesInfo?: SalesInfo;
}

export interface PurchaseInput {
  date: string;
  partyId: string;
  supplierBillNo: string;
  lines: PurchaseLine[];
  notes: string;
}

export interface EntryInput {
  date: string;
  partyId: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
  notes: string;
}

export interface MonthInput {
  month: number;
  year: number;
  fromDate: string;
  toDate: string;
  notes: string;
}

export interface ChallanInput {
  date: string;
  partyId: string;
  lines: ChallanLine[];
  bales: string;
  vehicle: string;
  lrNo: string;
  lrDate: string;
  through: string;
  place: string;
  notes: string;
}

export interface ErpActions {
  addParty: (input: PartyInput) => Party;
  updateParty: (id: string, input: PartyInput) => void;
  deleteParty: (id: string) => boolean;
  addItem: (input: ItemInput) => Item;
  updateItem: (id: string, input: ItemInput) => void;
  deleteItem: (id: string) => boolean;
  addSale: (input: SaleInput) => SaleInvoice;
  deleteSale: (id: string) => void;
  addPurchase: (input: PurchaseInput) => PurchaseEntry;
  deletePurchase: (id: string) => void;
  addEntry: (kind: MoneyEntry['kind'], input: EntryInput) => MoneyEntry;
  deleteEntry: (id: string) => void;
  addChallan: (input: ChallanInput) => DeliveryChallan;
  deleteChallan: (id: string) => void;
  addMonth: (input: MonthInput) => MonthPeriod;
  deleteMonth: (id: string) => void;
  resetDemo: () => void;
  clearAll: () => void;
  importDb: (text: string) => boolean;
  saveBooks: () => Promise<{ ok: boolean; message: string }>;
  discardChanges: () => void;
}

const nowISO = (): string => new Date().toISOString();

export function useErp(readOnly = false): {
  db: ErpDb;
  dirty: boolean;
  lastSavedAt: number | null;
  actions: ErpActions;
} {
  const [db, setDb] = useState<ErpDb>(() => loadDb());
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const dbRef = useRef<ErpDb>(db);
  const dirtyRef = useRef(false);
  const readOnlyRef = useRef(readOnly);

  // Pull the shared books from the cloud when the API is live (Vercel). Visitors and
  // the owner both see the same books; local cache/seed is the offline fallback.
  useEffect(() => {
    let cancelled = false;
    fetchCloudBooks().then(({ available, books }) => {
      if (cancelled || !available || !books || dirtyRef.current) return;
      dbRef.current = books;
      setDb(books);
      saveDb(books);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Losing the owner login (Lock or idle timeout) drops unsaved edits so they
  // cannot linger in a read-only view.
  useEffect(() => {
    readOnlyRef.current = readOnly;
    if (readOnly && dirtyRef.current) {
      const fresh = loadDb();
      dbRef.current = fresh;
      dirtyRef.current = false;
      setDb(fresh);
      setDirty(false);
    }
  }, [readOnly]);

  // Every entry edits the in-memory books and marks them dirty; only saveBooks writes to storage.
  // Hard stop: a read-only visitor (no owner login) can never mutate the books.
  const commit = useCallback((next: ErpDb) => {
    if (readOnlyRef.current) return;
    dbRef.current = next;
    dirtyRef.current = true;
    setDb(next);
    setDirty(true);
  }, []);

  const addParty = useCallback(
    (input: PartyInput): Party => {
      const party: Party = { ...input, id: uid('pty'), createdAt: nowISO() };
      commit({ ...dbRef.current, parties: [...dbRef.current.parties, party] });
      return party;
    },
    [commit],
  );

  const updateParty = useCallback(
    (id: string, input: PartyInput) => {
      const prev = dbRef.current;
      commit({
        ...prev,
        parties: prev.parties.map(party => (party.id === id ? { ...party, ...input } : party)),
      });
    },
    [commit],
  );

  const deleteParty = useCallback(
    (id: string): boolean => {
      const prev = dbRef.current;
      const used =
        prev.sales.some(sale => sale.partyId === id) ||
        prev.purchases.some(purchase => purchase.partyId === id) ||
        prev.entries.some(entry => entry.partyId === id) ||
        prev.challans.some(challan => challan.partyId === id);
      if (used) return false;
      commit({ ...prev, parties: prev.parties.filter(party => party.id !== id) });
      return true;
    },
    [commit],
  );

  const addItem = useCallback(
    (input: ItemInput): Item => {
      const item: Item = { ...input, id: uid('itm'), createdAt: nowISO() };
      commit({ ...dbRef.current, items: [...dbRef.current.items, item] });
      return item;
    },
    [commit],
  );

  const updateItem = useCallback(
    (id: string, input: ItemInput) => {
      const prev = dbRef.current;
      commit({
        ...prev,
        items: prev.items.map(item => (item.id === id ? { ...item, ...input } : item)),
      });
    },
    [commit],
  );

  const deleteItem = useCallback(
    (id: string): boolean => {
      const prev = dbRef.current;
      const used =
        prev.sales.some(sale => sale.lines.some(line => line.itemId === id)) ||
        prev.purchases.some(purchase => purchase.lines.some(line => line.itemId === id)) ||
        prev.challans.some(challan => challan.lines.some(line => line.itemId === id));
      if (used) return false;
      commit({ ...prev, items: prev.items.filter(item => item.id !== id) });
      return true;
    },
    [commit],
  );

  const addSale = useCallback(
    (input: SaleInput): SaleInvoice => {
      const prev = dbRef.current;
      const party = prev.parties.find(entry => entry.id === input.partyId);
      const gross = round2(input.lines.reduce((sum, line) => sum + line.amount, 0));
      const created: SaleInvoice = {
        id: uid('sale'),
        invoiceNo: nextSaleNo(prev.sales),
        date: input.date,
        partyId: input.partyId,
        lines: input.lines,
        transport: { ...EMPTY_TRANSPORT, ...input.transport },
        notes: input.notes,
        ...(input.salesInfo ? { salesInfo: { ...input.salesInfo } } : {}),
        totals: computeTotals(gross, party?.state ?? 'Tamil Nadu'),
        createdAt: nowISO(),
      };
      commit({ ...prev, sales: [...prev.sales, created] });
      return created;
    },
    [commit],
  );

  const deleteSale = useCallback(
    (id: string) => {
      const prev = dbRef.current;
      commit({ ...prev, sales: prev.sales.filter(sale => sale.id !== id) });
    },
    [commit],
  );

  const addPurchase = useCallback(
    (input: PurchaseInput): PurchaseEntry => {
      const prev = dbRef.current;
      const party = prev.parties.find(entry => entry.id === input.partyId);
      const gross = round2(input.lines.reduce((sum, line) => sum + line.amount, 0));
      const created: PurchaseEntry = {
        id: uid('pur'),
        purchaseNo: nextPurchaseNo(prev.purchases),
        supplierBillNo: input.supplierBillNo,
        date: input.date,
        partyId: input.partyId,
        lines: input.lines,
        notes: input.notes,
        totals: computePurchaseTotals(gross, party?.state ?? 'Tamil Nadu'),
        createdAt: nowISO(),
      };
      commit({ ...prev, purchases: [...prev.purchases, created] });
      return created;
    },
    [commit],
  );

  const deletePurchase = useCallback(
    (id: string) => {
      const prev = dbRef.current;
      commit({ ...prev, purchases: prev.purchases.filter(purchase => purchase.id !== id) });
    },
    [commit],
  );

  const addEntry = useCallback(
    (kind: MoneyEntry['kind'], input: EntryInput): MoneyEntry => {
      const prev = dbRef.current;
      const created: MoneyEntry = {
        id: uid(kind === 'Payment' ? 'pay' : 'rcp'),
        kind,
        no: nextEntryNo(prev.entries, kind),
        date: input.date,
        partyId: input.partyId,
        amount: round2(input.amount),
        mode: input.mode,
        reference: input.reference,
        notes: input.notes,
        createdAt: nowISO(),
      };
      commit({ ...prev, entries: [...prev.entries, created] });
      return created;
    },
    [commit],
  );

  const deleteEntry = useCallback(
    (id: string) => {
      const prev = dbRef.current;
      commit({ ...prev, entries: prev.entries.filter(entry => entry.id !== id) });
    },
    [commit],
  );

  const addChallan = useCallback(
    (input: ChallanInput): DeliveryChallan => {
      const prev = dbRef.current;
      const created: DeliveryChallan = {
        id: uid('dc'),
        dcNo: nextChallanNo(prev.challans),
        date: input.date,
        partyId: input.partyId,
        lines: input.lines,
        bales: input.bales,
        vehicle: input.vehicle,
        lrNo: input.lrNo,
        lrDate: input.lrDate,
        through: input.through,
        place: input.place,
        notes: input.notes,
        createdAt: nowISO(),
      };
      commit({ ...prev, challans: [...prev.challans, created] });
      return created;
    },
    [commit],
  );

  const deleteChallan = useCallback(
    (id: string) => {
      const prev = dbRef.current;
      commit({ ...prev, challans: prev.challans.filter(challan => challan.id !== id) });
    },
    [commit],
  );

  const addMonth = useCallback(
    (input: MonthInput): MonthPeriod => {
      const prev = dbRef.current;
      const created: MonthPeriod = { ...input, id: uid('period'), createdAt: nowISO() };
      const existing = prev.months ?? [];
      const duplicate = existing.find(period => period.year === input.year && period.month === input.month);
      const nextMonths = duplicate
        ? existing.map(period => (period.id === duplicate.id ? { ...period, ...input } : period))
        : [...existing, created];
      commit({ ...prev, months: nextMonths });
      return created;
    },
    [commit],
  );

  const deleteMonth = useCallback(
    (id: string) => {
      const prev = dbRef.current;
      commit({ ...prev, months: (prev.months ?? []).filter(period => period.id !== id) });
    },
    [commit],
  );

  const resetDemo = useCallback(() => {
    commit(createSeedDb());
  }, [commit]);

  const clearAll = useCallback(() => {
    commit(emptyDb());
  }, [commit]);

  const importDb = useCallback(
    (text: string): boolean => {
      if (readOnlyRef.current) return false;
      const parsed = parseDbJson(text);
      if (!parsed) return false;
      commit(parsed);
      return true;
    },
    [commit],
  );

  const saveBooks = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (readOnlyRef.current) return { ok: false, message: 'Owner login required to save' };
    const books = dbRef.current;
    const localOk = saveDb(books);
    const cloud = await saveCloudBooks(books, getSessionPassword());
    if (cloud.available) {
      if (!cloud.ok) {
        return {
          ok: false,
          message:
            cloud.error === 'Owner password required.' || cloud.error === 'Current owner password is wrong.'
              ? 'Owner login expired — lock and login again'
              : cloud.error || 'Could not save to the shared books',
        };
      }
      dirtyRef.current = false;
      setDirty(false);
      setLastSavedAt(Date.now());
      return { ok: true, message: 'Books saved for everyone' };
    }
    if (localOk) {
      dirtyRef.current = false;
      setDirty(false);
      setLastSavedAt(Date.now());
      return { ok: true, message: 'Books saved in this browser' };
    }
    return { ok: false, message: 'Could not save — browser storage is blocked or full' };
  }, []);

  const discardChanges = useCallback(() => {
    const fresh = loadDb();
    dbRef.current = fresh;
    dirtyRef.current = false;
    setDb(fresh);
    setDirty(false);
  }, []);

  return {
    db,
    dirty,
    lastSavedAt,
    actions: {
      addParty,
      updateParty,
      deleteParty,
      addItem,
      updateItem,
      deleteItem,
      addSale,
      deleteSale,
      addPurchase,
      deletePurchase,
      addEntry,
      deleteEntry,
      addChallan,
      deleteChallan,
      addMonth,
      deleteMonth,
      resetDemo,
      clearAll,
      importDb,
      saveBooks,
      discardChanges,
    },
  };
}
