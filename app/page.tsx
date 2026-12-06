
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigurationError } from '@/supabase';

type Tab = 'home' | 'search' | 'compare' | 'favorites' | 'account';
type SortMode = 'relevant' | 'cheapest' | 'expensive' | 'savings';
type Relation<T> = T | T[] | null;

interface StorePrice {
  id: string;
  amount: number | string;
  currency_code: string;
  stores?: Relation<{ name_ar?: string }>;
}

interface ProductItem {
  id: string;
  name_ar: string;
  name_en?: string;
  quantity_value?: number | null;
  quantity_unit?: string | null;
  barcodes?: { barcode: string }[];
  prices?: StorePrice[];
}

interface OfferItem {
  id: string;
  previous_price: number | string;
  offer_price: number | string;
  currency_code: string;
  products?: Relation<{ id: string; name_ar: string }>;
  stores?: Relation<{ name_ar: string }>;
}

interface StoreItem {
  id: string;
  name_ar: string;
}

function one<T>(relation: Relation<T> | undefined): T | undefined {
  return Array.isArray(relation) ? relation[0] : relation ?? undefined;
}

export default function WaffirApp() {
  const [tab, setTab] = useState<Tab>('home');
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [dataError, setDataError] = useState('');

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('relevant');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      setLoading(true);
      setDataError('');

      if (!supabase) {
        setDataError(supabaseConfigurationError);
        setLoading(false);
        return;
      }

      try {
        const client = supabase;
        const [prodRes, offerRes, storeRes] = await Promise.all([
          client
            .from('products')
            .select('id, name_ar, name_en, quantity_value, quantity_unit, barcodes(barcode), prices(id, amount, currency_code, stores(name_ar))')
            .order('created_at', { ascending: false }),
          client
            .from('offers')
            .select('id, previous_price, offer_price, currency_code, products(id, name_ar), stores(name_ar)')
            .eq('is_active', true)
            .order('created_at', { ascending: false }),
          client.from('stores').select('id, name_ar').order('created_at', { ascending: false }),
        ]);

        if (cancelled) return;
        setOffers((offerRes.data as unknown as OfferItem[] | null) ?? []);
        setProducts((prodRes.data as ProductItem[] | null) ?? []);
        setStores((storeRes.data as StoreItem[] | null) ?? []);

        const error = prodRes.error ?? offerRes.error ?? storeRes.error;
        if (error) setDataError(`تعذر تحميل بعض بيانات Supabase: ${error.message}`);
      } catch (error) {
        if (!cancelled) {
          setDataError(error instanceof Error ? error.message : 'حدث خطأ غير متوقع أثناء الاتصال بقاعدة البيانات.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchData();
    return () => {
      cancelled = true;
    };
  }, []);

  const getSortedPrices = (p: ProductItem) =>
    [...(p.prices ?? [])].sort((a, b) => Number(a.amount) - Number(b.amount));

  const getBestPrice = (p: ProductItem) => {
    const sorted = getSortedPrices(p);
    return Number(sorted[0]?.amount ?? 0);
  };

  const getCurrency = (p: ProductItem) => getSortedPrices(p)[0]?.currency_code ?? 'IQD';

  const getSavePct = (p: ProductItem) => {
    const sorted = getSortedPrices(p);
    if (sorted.length < 2) return 0;
    const min = Number(sorted[0].amount);
    const max = Number(sorted[sorted.length - 1].amount);
    if (!max || max <= min) return 0;
    return Number((((max - min) / max) * 100).toFixed(1));
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        showToast('يمكنك مقارنة 4 منتجات كحد أقصى');
        return prev;
      }
      showToast('تمت الإضافة للمقارنة');
      return [...prev, id];
    });
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!q) return true;
      const inName = p.name_ar?.toLowerCase().includes(q) || p.name_en?.toLowerCase().includes(q);
      const inBarcode = p.barcodes?.some((b) => b.barcode.includes(q));
      return inName || inBarcode;
    });

    if (sort === 'cheapest') return [...list].sort((a, b) => getBestPrice(a) - getBestPrice(b));
    if (sort === 'expensive') return [...list].sort((a, b) => getBestPrice(b) - getBestPrice(a));
    if (sort === 'savings') return [...list].sort((a, b) => getSavePct(b) - getSavePct(a));
    return list;
  }, [products, query, sort]);

  const favoriteProducts = products.filter((p) => favorites.includes(p.id));
  const compareProducts = products.filter((p) => compareIds.includes(p.id));

  const renderProductCard = (p: ProductItem) => {
    const best = getBestPrice(p);
    const savePct = getSavePct(p);
    const storesCount = p.prices?.length ?? 0;

    return (
      <button
        key={p.id}
        onClick={() => setSelectedProduct(p)}
        className="min-w-[165px] max-w-[165px] text-right bg-[#112A21] border border-[#1E4435] rounded-2xl p-3 flex flex-col gap-2 shrink-0"
      >
        <div className="h-20 rounded-xl bg-[#0C2019] flex items-center justify-center text-[#22C58B] text-2xl">
          📦
        </div>
        <p className="font-bold text-sm text-white line-clamp-2">{p.name_ar}</p>
        {p.quantity_value && (
          <p className="text-[11px] text-[#9BB5AA]">
            {p.quantity_value} {p.quantity_unit ?? ''}
          </p>
        )}
        <p className="text-base font-extrabold text-white mt-auto">
          {best > 0 ? `${getCurrency(p)} ${Number(best).toLocaleString()}` : 'بدون سعر'}
        </p>
        <p className="text-[11px] text-[#22C58B]">
          {storesCount > 0 ? `في ${storesCount} متاجر` : 'لا توجد أسعار بعد'}
          {savePct > 0 ? ` · وفر حتى ${savePct}%` : ''}
        </p>
      </button>
    );
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#0A1A14] text-white pb-24 font-sans">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#22C58B] text-[#0A1A14] font-bold text-xs px-4 py-2 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      {tab === 'home' && (
        <div>
          <header className="bg-[#0F2A20] px-4 pt-5 pb-6 rounded-b-3xl border-b border-[#1E4435]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h1 className="text-xl font-extrabold tracking-wide">
                  WAFFIR <span className="text-[#22C58B]">وفّر</span>
                </h1>
                <p className="text-xs text-[#9BB5AA] mt-0.5">قارن الأسعار، واختر الأفضل، ووفّر أكثر.</p>
              </div>
              <button
                onClick={() => showToast('لا توجد إشعارات جديدة')}
                className="w-10 h-10 rounded-full bg-[#16382B] flex items-center justify-center border border-[#245240]"
              >
                🔔
              </button>
            </div>

            <div className="flex gap-2 mt-3">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && setTab('search')}
                placeholder="ابحث عن منتج، علامة، باركود..."
                className="flex-1 bg-[#0A1E17] border border-[#1E4435] rounded-2xl px-4 py-3 text-sm text-white placeholder-[#7A968B] outline-none"
              />
              <button
                onClick={() => setTab('search')}
                className="w-12 rounded-2xl bg-[#22C58B] text-[#0A1A14] font-bold text-lg flex items-center justify-center"
              >
                🔍
              </button>
            </div>
          </header>

          <main className="px-4 py-5 space-y-6">
            {dataError && (
              <p role="alert" className="rounded-2xl border border-red-800 bg-red-950/40 p-4 text-sm text-red-200">
                {dataError}
              </p>
            )}
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: 'العروض', icon: '⚡', action: () => setTab('search') },
                { label: 'المتاجر', icon: '🏪', action: () => showToast(`${stores.length} متاجر متاحة`) },
                { label: 'قوائمي', icon: '📋', action: () => setTab('favorites') },
                { label: 'البحث', icon: '⛶', action: () => setTab('search') },
              ].map((item) => (
                <button key={item.label} onClick={item.action} className="flex flex-col items-center gap-1.5">
                  <div className="w-14 h-14 rounded-2xl bg-[#112A21] border border-[#1E4435] flex items-center justify-center text-xl">
                    {item.icon}
                  </div>
                  <span className="text-xs text-[#D7E6DF]">{item.label}</span>
                </button>
              ))}
            </div>

            {loading ? (
              <p className="text-center text-sm text-[#9BB5AA] py-8">جاري تحميل البيانات من القاعدة...</p>
            ) : (
              <>
                <section>
                  <h2 className="font-extrabold text-base mb-3">العروض المميزة</h2>
                  {offers.length === 0 ? (
                    <p className="text-xs text-[#9BB5AA] bg-[#112A21] border border-[#1E4435] rounded-2xl p-4">
                      لا توجد عروض نشطة حالياً. أضف العروض من قاعدة البيانات.
                    </p>
                  ) : (
                    <div className="grid gap-3">
                      {offers.slice(0, 3).map((offer) => {
                        const previousPrice = Number(offer.previous_price);
                        const offerPrice = Number(offer.offer_price);
                        const product = one(offer.products);
                        const store = one(offer.stores);
                        const pct = previousPrice > 0
                          ? Math.round(((previousPrice - offerPrice) / previousPrice) * 100)
                          : 0;
                        return (
                          <div
                            key={offer.id}
                            className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-4 flex justify-between items-center"
                          >
                            <div>
                              <span className="inline-block text-xs px-2.5 py-0.5 rounded-full bg-[#22C58B] text-[#0A1A14] font-extrabold mb-1.5">
                                -{pct}%
                              </span>
                              <h3 className="font-extrabold text-sm">{product?.name_ar ?? 'منتج'}</h3>
                              <p className="text-xs text-[#9BB5AA]">{store?.name_ar ?? 'متجر'}</p>
                            </div>
                            <div className="text-left">
                              <p className="text-base font-extrabold">
                                {offer.currency_code} {offerPrice.toLocaleString()}
                              </p>
                              <p className="text-xs text-[#7A968B] line-through">
                                {offer.currency_code} {previousPrice.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section>
                  <h2 className="font-extrabold text-base mb-3">أحدث المنتجات</h2>
                  {products.length === 0 ? (
                    <p className="text-xs text-[#9BB5AA] bg-[#112A21] border border-[#1E4435] rounded-2xl p-4">
                      لا توجد منتجات مضافة بعد. أضف منتجاتك من Supabase لتظهر هنا تلقائياً.
                    </p>
                  ) : (
                    <div className="flex gap-3 overflow-x-auto pb-2">{products.map(renderProductCard)}</div>
                  )}
                </section>

                <section>
                  <h2 className="font-extrabold text-base mb-3">المتاجر المتاحة</h2>
                  {stores.length === 0 ? (
                    <p className="text-xs text-[#9BB5AA] bg-[#112A21] border border-[#1E4435] rounded-2xl p-4">
                      لم تتم إضافة متاجر بعد.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {stores.map((store) => (
                        <div
                          key={store.id}
                          className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-3 flex items-center justify-between"
                        >
                          <span className="font-bold text-sm">{store.name_ar}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[#22C58B]/15 text-[#22C58B]">
                            نشط
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </main>
        </div>
      )}

      {tab === 'search' && (
        <div className="p-4 space-y-4">
          <h1 className="text-xl font-extrabold">البحث</h1>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="اسم المنتج أو رقم الباركود..."
            className="w-full bg-[#112A21] border border-[#1E4435] rounded-2xl px-4 py-3 text-sm text-white placeholder-[#7A968B] outline-none"
          />

          <div className="flex gap-2 overflow-x-auto pb-1">
            {(
              [
                ['relevant', 'الأنسب'],
                ['cheapest', 'الأرخص أولاً'],
                ['expensive', 'الأغلى أولاً'],
                ['savings', 'الأكثر توفيراً'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSort(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 ${
                  sort === key ? 'bg-[#22C58B] text-[#0A1A14]' : 'bg-[#112A21] border border-[#1E4435] text-[#D7E6DF]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-3">
            {filteredProducts.length === 0 ? (
              <p className="text-center text-xs text-[#9BB5AA] py-8">لا توجد نتائج مطابقة.</p>
            ) : (
              filteredProducts.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setSelectedProduct(p)}
                  className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-3.5 flex justify-between items-center cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-sm">{p.name_ar}</p>
                    <p className="text-xs text-[#22C58B] mt-1">
                      {p.prices?.length ? `في ${p.prices.length} متاجر` : 'بدون أسعار'}
                    </p>
                  </div>
                  <p className="font-extrabold">
                    {getBestPrice(p) > 0 ? `${getCurrency(p)} ${Number(getBestPrice(p)).toLocaleString()}` : '—'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'compare' && (
        <div className="p-4 space-y-4">
          <h1 className="text-xl font-extrabold">المقارنة</h1>
          {compareProducts.length === 0 ? (
            <div className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-8 text-center mt-10">
              <p className="font-bold">لا توجد منتجات للمقارنة</p>
              <button onClick={() => setTab('search')} className="mt-4 bg-[#22C58B] text-[#0A1A14] px-5 py-2.5 rounded-xl font-bold text-sm">
                ابحث عن منتج
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              {compareProducts.map((p) => (
                <div key={p.id} className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-4 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{p.name_ar}</p>
                    <p className="text-xs text-[#22C58B]">
                      أقل سعر: {getCurrency(p)} {Number(getBestPrice(p)).toLocaleString()}
                    </p>
                  </div>
                  <button onClick={() => toggleCompare(p.id)} className="text-xs text-red-400">
                    إزالة
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'favorites' && (
        <div className="p-4 space-y-4">
          <h1 className="text-xl font-extrabold">المفضلة</h1>
          {favoriteProducts.length === 0 ? (
            <div className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-8 text-center mt-10">
              <p className="font-bold">لا توجد منتجات محفوظة</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {favoriteProducts.map((p) => (
                <div key={p.id} onClick={() => setSelectedProduct(p)} className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-4 flex justify-between items-center">
                  <p className="font-bold">{p.name_ar}</p>
                  <button onClick={(e) => { e.stopPropagation(); toggleFavorite(p.id); }} className="text-red-400 text-lg">♥</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'account' && (
        <div className="p-4 space-y-4">
          <div className="bg-[#112A21] border border-[#1E4435] rounded-2xl p-5 text-center">
            <p className="font-extrabold text-lg">حسابي</p>
            <p className="text-xs text-[#9BB5AA] mt-1">متصل بقاعدة بيانات WAFFIR</p>
          </div>
        </div>
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center">
          <div className="w-full max-w-md bg-[#0F2A20] border-t border-[#1E4435] rounded-t-3xl p-5 space-y-4">
            <div className="flex justify-between items-start">
              <h2 className="text-lg font-extrabold">{selectedProduct.name_ar}</h2>
              <button onClick={() => setSelectedProduct(null)} className="w-8 h-8 rounded-full bg-[#16382B]">✕</button>
            </div>

            <div className="space-y-2">
              {getSortedPrices(selectedProduct).length === 0 ? (
                <p className="text-xs text-[#9BB5AA]">لا توجد أسعار مسجلة لهذا المنتج.</p>
              ) : (
                getSortedPrices(selectedProduct).map((sp, i) => (
                  <div
                    key={sp.id}
                    className={`p-3 rounded-xl border flex justify-between items-center ${
                      i === 0 ? 'border-[#22C58B] bg-[#22C58B]/10' : 'border-[#1E4435] bg-[#112A21]'
                    }`}
                  >
                    <span className="font-bold text-sm">{one(sp.stores)?.name_ar ?? 'متجر'}</span>
                    <span className="font-extrabold">
                      {sp.currency_code} {Number(sp.amount).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <button onClick={() => toggleCompare(selectedProduct.id)} className="flex-1 py-3 rounded-xl bg-[#22C58B] text-[#0A1A14] font-bold text-sm">
                {compareIds.includes(selectedProduct.id) ? 'في المقارنة ✓' : 'أضف للمقارنة'}
              </button>
              <button onClick={() => toggleFavorite(selectedProduct.id)} className="px-4 py-3 rounded-xl bg-[#16382B] border border-[#245240] text-lg">
                {favorites.includes(selectedProduct.id) ? '♥' : '♡'}
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-0 inset-x-0 bg-[#0D231B] border-t border-[#1E4435] px-2 py-2 flex justify-around">
        {(
          [
            ['home', 'الرئيسية', '🏠'],
            ['search', 'البحث', '🔍'],
            ['compare', 'المقارنة', '⇄'],
            ['favorites', 'المفضلة', '♡'],
            ['account', 'حسابي', '👤'],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex flex-col items-center gap-0.5 text-[11px] font-bold ${
              tab === key ? 'text-[#22C58B]' : 'text-[#9BB5AA]'
            }`}
          >
            <span className="text-lg">{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
