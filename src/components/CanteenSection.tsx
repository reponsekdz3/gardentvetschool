import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import {
  adjustCanteenStock,
  createCanteenProduct,
  recordCanteenSale,
  updateCanteenProduct,
} from '../api/client';
import {
  computeCanteenOverview,
  formatShortDateTime,
} from '../shared/schoolRules';
import type { CanteenProduct, SchoolSnapshot } from '../shared/types';

interface CanteenSectionProps {
  snapshot: SchoolSnapshot;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function CanteenSection({
  snapshot,
  onRefresh,
  onNotify,
}: CanteenSectionProps) {
  const overview = useMemo(
    () => computeCanteenOverview(snapshot.canteenProducts, snapshot.canteenSales),
    [snapshot.canteenProducts, snapshot.canteenSales]
  );

  const [saleProductId, setSaleProductId] = useState(
    snapshot.canteenProducts[0]?.id ?? ''
  );
  const [saleQty, setSaleQty] = useState('1');
  const [buyerNote, setBuyerNote] = useState('');

  const [prodName, setProdName] = useState('');
  const [prodCat, setProdCat] =
    useState<CanteenProduct['category']>('Bakery & Snacks');
  const [prodPrice, setProdPrice] = useState('500');
  const [prodStock, setProdStock] = useState('40');

  const [adjProductId, setAdjProductId] = useState(
    snapshot.canteenProducts[0]?.id ?? ''
  );
  const [adjType, setAdjType] = useState<'restock' | 'damaged_expired'>('restock');
  const [adjQty, setAdjQty] = useState('20');
  const [adjNote, setAdjNote] = useState('Daily supplier delivery');

  // Catalog search, category filter & inline edit
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CanteenProduct['category']>('all');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState<CanteenProduct['category']>('Bakery & Snacks');
  const [editPrice, setEditPrice] = useState('500');
  const [editThreshold, setEditThreshold] = useState('10');
  const [editActive, setEditActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return snapshot.canteenProducts.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    });
  }, [snapshot.canteenProducts, productSearch, categoryFilter]);

  const activeProducts = useMemo(
    () => snapshot.canteenProducts.filter((p) => p.active),
    [snapshot.canteenProducts]
  );

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      onNotify(msg);
    } catch (err: any) {
      setError(err.message || 'Canteen operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportSalesCsv = () => {
    const header = ['Receipt', 'Product', 'Quantity', 'Unit Price (RWF)', 'Total (RWF)', 'Buyer Note', 'Cashier', 'Timestamp'];
    const rows = snapshot.canteenSales.map((s) => [
      s.receiptNo,
      `"${s.productName}"`,
      s.quantity,
      s.unitPrice,
      s.totalAmount,
      `"${s.buyerNote}"`,
      `"${s.soldByName}"`,
      s.createdAt,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-canteen-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            School Canteen POS &amp; Stock Inventory
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Dedicated Canteen operations (strictly separated from Accountant tuition fees): Point-of-Sale transactions, automatic stock deduction, restocks, and damaged/expired tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportSalesCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Canteen Sales CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-green-900/15 bg-white p-4">
          <p className="text-xs font-semibold text-stone-500">Available Products</p>
          <p className="text-2xl font-extrabold font-mono text-green-950 mt-1">
            {overview.availableProducts}/{overview.totalProducts}
          </p>
        </div>
        <div className="rounded-2xl border border-yellow-300 bg-yellow-50/70 p-4">
          <p className="text-xs font-semibold text-amber-900">Low / Out of Stock</p>
          <p className="text-2xl font-extrabold font-mono text-amber-900 mt-1">
            {overview.lowStockCount} Low · {overview.outOfStockCount} Out
          </p>
        </div>
        <div className="rounded-2xl border border-green-900/15 bg-white p-4">
          <p className="text-xs font-semibold text-green-800">Today&apos;s POS Revenue</p>
          <p className="text-2xl font-extrabold font-mono text-green-900 mt-1">
            {overview.todaySalesValue.toLocaleString()} RWF
          </p>
          <p className="text-[11px] text-stone-500">{overview.todaySalesCount} sale(s) today</p>
        </div>
        <div className="rounded-2xl border border-green-900/15 bg-green-950 text-white p-4">
          <p className="text-xs font-semibold text-yellow-300">Total Logged Canteen Sales</p>
          <p className="text-2xl font-extrabold font-mono text-white mt-1">
            {overview.totalSalesValue.toLocaleString()} RWF
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* POS Quick Sale + Stock Adjustment + Add Product */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* POS Sale */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                recordCanteenSale({
                  productId: saleProductId || activeProducts[0]?.id || '',
                  quantity: Number(saleQty),
                  buyerNote: buyerNote || 'Counter Sale',
                }),
              'POS sale completed & stock automatically decremented.'
            ).then(() => setBuyerNote(''));
          }}
          className="rounded-2xl border border-yellow-300 bg-yellow-50/60 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-green-800" />
              Record Canteen Sale (POS)
            </h2>
            <span className="text-xs font-mono font-extrabold text-green-900 tabular-nums">
              Total:{' '}
              {(
                (snapshot.canteenProducts.find((p) => p.id === saleProductId)?.unitPrice ?? 0) *
                Math.max(1, Number(saleQty) || 1)
              ).toLocaleString()}{' '}
              RWF
            </span>
          </div>
          <select
            value={saleProductId}
            onChange={(e) => setSaleProductId(e.target.value)}
            aria-label="Select canteen product for sale"
            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
          >
            {(activeProducts.length > 0 ? activeProducts : snapshot.canteenProducts).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.unitPrice.toLocaleString()} RWF ({p.stockQty} in stock)
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              required
              value={saleQty}
              onChange={(e) => setSaleQty(e.target.value)}
              placeholder="Quantity"
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono"
            />
            <input
              type="text"
              value={buyerNote}
              onChange={(e) => setBuyerNote(e.target.value)}
              placeholder="Student / Note"
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
          >
            Complete Sale &amp; Deduct Stock
          </button>
        </form>

        {/* Restock / Damaged Adjustment */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                adjustCanteenStock({
                  productId: adjProductId || snapshot.canteenProducts[0]?.id || '',
                  movementType: adjType,
                  quantity: Number(adjQty),
                  note: adjNote,
                }),
              'Stock movement recorded.'
            );
          }}
          className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
        >
          <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-green-800" />
            Restock or Damaged / Expired
          </h2>
          <select
            value={adjProductId}
            onChange={(e) => setAdjProductId(e.target.value)}
            aria-label="Select product for stock adjustment"
            className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
          >
            {snapshot.canteenProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Stock: {p.stockQty})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
            >
              <option value="restock">Restock (+)</option>
              <option value="damaged_expired">Damaged / Expired (-)</option>
            </select>
            <input
              type="number"
              min={1}
              required
              value={adjQty}
              onChange={(e) => setAdjQty(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
            />
          </div>
          <input
            type="text"
            value={adjNote}
            onChange={(e) => setAdjNote(e.target.value)}
            placeholder="Reason / batch note"
            className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 min-h-[42px] rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
          >
            Update Inventory
          </button>
        </form>

        {/* Add New Product */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                createCanteenProduct({
                  name: prodName,
                  category: prodCat,
                  unitPrice: Number(prodPrice),
                  stockQty: Number(prodStock),
                  lowStockThreshold: 10,
                }),
              'Added new canteen product.'
            ).then(() => setProdName(''));
          }}
          className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
        >
          <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
            <Plus className="w-4 h-4 text-green-800" />
            Add New Canteen Item
          </h2>
          <input
            type="text"
            required
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            placeholder="Item name (e.g. Passion Juice 500ml)"
            className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
          />
          <select
            value={prodCat}
            onChange={(e) => setProdCat(e.target.value as any)}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
          >
            <option value="Bakery & Snacks">Bakery &amp; Snacks</option>
            <option value="Beverages">Beverages</option>
            <option value="Hot Meals">Hot Meals</option>
            <option value="Stationery">Stationery</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={50}
              required
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              placeholder="Price (RWF)"
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
            />
            <input
              type="number"
              min={0}
              required
              value={prodStock}
              onChange={(e) => setProdStock(e.target.value)}
              placeholder="Initial Stock"
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-yellow-50 hover:bg-yellow-100 text-green-950 text-xs font-extrabold cursor-pointer"
          >
            Add Item to Catalog
          </button>
        </form>
      </div>

      {/* Product Stock Grid + Inline Edit */}
      <div className="rounded-2xl border border-green-900/12 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-green-950 flex items-center gap-2">
            <Package className="w-4 h-4 text-green-800" />
            Current Canteen Catalog &amp; Stock Alerts
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search item..."
                aria-label="Search canteen catalog"
                className="pl-8 pr-3 py-1.5 rounded-xl border border-stone-200 bg-[#f7f9f6] text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              aria-label="Filter canteen products by category"
              className="px-3 py-1.5 rounded-xl border border-stone-200 bg-[#f7f9f6] text-xs font-semibold"
            >
              <option value="all">All Categories</option>
              <option value="Bakery & Snacks">Bakery &amp; Snacks</option>
              <option value="Beverages">Beverages</option>
              <option value="Hot Meals">Hot Meals</option>
              <option value="Stationery">Stationery</option>
            </select>
          </div>
        </div>

        {editingProductId && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  updateCanteenProduct(editingProductId, {
                    name: editName,
                    category: editCat,
                    unitPrice: Number(editPrice),
                    lowStockThreshold: Number(editThreshold),
                    active: editActive,
                  }),
                'Canteen product updated.'
              ).then(() => setEditingProductId(null));
            }}
            className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-green-950">Edit Canteen Catalog Item</h3>
              <button
                type="button"
                onClick={() => setEditingProductId(null)}
                className="text-xs font-bold text-stone-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Item name"
                className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs"
              />
              <select
                value={editCat}
                onChange={(e) => setEditCat(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs"
              >
                <option value="Bakery & Snacks">Bakery &amp; Snacks</option>
                <option value="Beverages">Beverages</option>
                <option value="Hot Meals">Hot Meals</option>
                <option value="Stationery">Stationery</option>
              </select>
              <input
                type="number"
                min={50}
                required
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                aria-label="Edit unit price"
                className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-mono"
              />
              <input
                type="number"
                min={1}
                required
                value={editThreshold}
                onChange={(e) => setEditThreshold(e.target.value)}
                aria-label="Edit low stock threshold"
                className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-mono"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-green-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                />
                Item Active in POS
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
              >
                Save Item Changes
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProducts.map((p) => {
            const isLow = p.stockQty > 0 && p.stockQty <= p.lowStockThreshold;
            const isOut = p.stockQty === 0;
            const selected = saleProductId === p.id;
            const stockPct = Math.min(
              100,
              Math.round((p.stockQty / Math.max(p.lowStockThreshold * 4, 40)) * 100)
            );
            return (
              <div
                key={p.id}
                className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                  !p.active
                    ? 'border-stone-200 bg-stone-100 opacity-70'
                    : selected
                    ? 'border-green-900 bg-yellow-50/70'
                    : isOut
                    ? 'border-red-200 bg-red-50/40'
                    : isLow
                    ? 'border-amber-300 bg-amber-50/50'
                    : 'border-stone-200 bg-[#f7f9f6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSaleProductId(p.id)}
                    className="min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <p className="text-xs font-bold text-green-950 truncate">
                      {p.name} {!p.active ? '(Inactive)' : ''}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {p.category} · {p.unitPrice.toLocaleString()} RWF
                    </p>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProductId(p.id);
                        setEditName(p.name);
                        setEditCat(p.category);
                        setEditPrice(String(p.unitPrice));
                        setEditThreshold(String(p.lowStockThreshold));
                        setEditActive(p.active);
                      }}
                      title="Edit product"
                      className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-yellow-50 text-green-900 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <div className="text-right">
                      <p className="text-sm font-extrabold font-mono text-green-950 tabular-nums">
                        {p.stockQty}
                      </p>
                      {(isLow || isOut) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700">
                          <AlertTriangle className="w-3 h-3" />
                          {isOut ? 'Out' : 'Low'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isOut ? 'bg-red-600' : isLow ? 'bg-amber-500' : 'bg-green-700'
                    }`}
                    style={{ width: `${stockPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Scrollable Sales & Stock Movements Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-green-950">
            POS Sales History ({snapshot.canteenSales.length})
          </h2>
          <div className="divide-y divide-stone-100 text-xs max-h-96 overflow-y-auto pr-1">
            {snapshot.canteenSales.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-green-950">
                    <span className="font-mono">{s.receiptNo}</span> · {s.productName} × {s.quantity}
                  </p>
                  <p className="text-stone-500">
                    {s.buyerNote} · {formatShortDateTime(s.createdAt)}
                  </p>
                </div>
                <span className="font-mono font-extrabold text-green-900 shrink-0">
                  {s.totalAmount.toLocaleString()} RWF
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-green-950">
            Full Stock Movement Audit ({snapshot.canteenStockMovements.length})
          </h2>
          <div className="divide-y divide-stone-100 text-xs max-h-96 overflow-y-auto pr-1">
            {snapshot.canteenStockMovements.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-green-950">{m.productName}</p>
                  <p className="text-stone-500">
                    {m.movementType} · {m.note} · {formatShortDateTime(m.createdAt)}
                  </p>
                </div>
                <span
                  className={`font-mono font-extrabold shrink-0 ${
                    m.quantityDelta > 0 ? 'text-green-800' : 'text-red-700'
                  }`}
                >
                  {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
