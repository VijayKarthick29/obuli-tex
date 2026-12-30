import { useCallback, useRef, useState } from 'react';
import type {
  ChallanLine,
  DeliveryChallan,
  ErpDb,
  Item,
  MoneyEntry,
  Party,
  PaymentMode,
  PurchaseEntry,
  PurchaseLine,
  SaleInvoice,
  SaleLine,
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
  resetDemo: () => void;
  clearAll: () => void;
  importDb: (text: string) => boolean;
  saveBooks: () => boolean;
  discardChanges: () => void;
}

const nowISO = (): string => new Date().toISOString();

export function useErp(): {
  db: ErpDb;
  dirty: boolean;
  lastSavedAt: number | null;
  actions: ErpActions;
} {
  const [db, setDb] = useState<ErpDb>(() => loadDb());
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const dbRef = useRef<ErpDb>(db);

  // Every entry edits the in-memory books and marks them dirty; only saveBooks writes to storage.
  const commit = useCallback((next: ErpDb) => {
    dbRef.current = next;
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

  const resetDemo = useCallback(() => {
    commit(createSeedDb());
  }, [commit]);

  const clearAll = useCallback(() => {
    commit(emptyDb());
  }, [commit]);

  const importDb = useCallback(
    (text: string): boolean => {
      const parsed = parseDbJson(text);
      if (!parsed) return false;
      commit(parsed);
      return true;
    },
    [commit],
  );

  const saveBooks = useCallback((): boolean => {
    const ok = saveDb(dbRef.current);
    if (ok) {
      setDirty(false);
      setLastSavedAt(Date.now());
    }
    return ok;
  }, []);

  const discardChanges = useCallback(() => {
    const fresh = loadDb();
    dbRef.current = fresh;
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
      resetDemo,
      clearAll,
      importDb,
      saveBooks,
      discardChanges,
    },
  };
}
