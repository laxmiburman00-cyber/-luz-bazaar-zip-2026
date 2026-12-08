import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  IndianRupee,
  Package,
  Palette,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  X
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import {
  bulkUpdateProductStatusInSupabase,
  bulkUpsertProductsToSupabase,
  fetchAdminProductsFromSupabase,
  isSupabaseActive,
  updateProductInSupabase
} from '../../utils/supabaseClient';
import { adminFetch } from '../../utils/adminAuthFetch';
import {
  getProductAvailableColors,
  normalizeProductColorVariants
} from '../../utils/productColors';

interface AdminProductManagementProps {
  products: BazaarProduct[];
  onProductsChange: (updater: (prev: BazaarProduct[]) => BazaarProduct[]) => void;
  onBackToStorefront: () => void;
  onShowToast?: (message: string) => void;
  onOpenSettings?: () => void;
  embedded?: boolean;
}

interface ImportSkuResult {
  sku: string;
  id?: string;
  success: boolean;
  source: string;
  title?: string;
  image?: string;
  price?: number;
  retailPriceUSD?: number;
  variantsCount?: number;
  notice?: string;
}

const PAGE_SIZE = 25;

function parseSkuInput(raw: string): string[] {
  const parts = raw
    .split(/[\s,;\n\r]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(parts));
}

function ProductThumbnail({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-10 h-11 rounded-md border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400 shrink-0"
        title={alt}
      >
        <Package className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-10 h-11 rounded-md object-cover border border-slate-200 bg-slate-100 shrink-0"
    />
  );
}

export const AdminProductManagement: React.FC<AdminProductManagementProps> = ({
  products,
  onProductsChange,
  onBackToStorefront,
  onShowToast,
  onOpenSettings,
  embedded = false
}) => {
  const [skuText, setSkuText] = useState('');
  const [markupMultiplier, setMarkupMultiplier] = useState<number>(1);
  const [usdToInr, setUsdToInr] = useState<number>(87);
  const [customPriceInr, setCustomPriceInr] = useState<string>('');
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResults, setImportResults] = useState<ImportSkuResult[] | null>(null);
  const [importSummaryMsg, setImportSummaryMsg] = useState<string | null>(null);
  const [quickPrices, setQuickPrices] = useState<Record<string, string>>({});
  const [savingQuickId, setSavingQuickId] = useState<string | null>(null);

  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [serverMeta, setServerMeta] = useState<{
    cjApiConfigured: boolean;
    supabaseConfigured: boolean;
  }>({
    cjApiConfigured: false,
    supabaseConfigured: false
  });

  // Search, Filter, Selection, Inline Edit, Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [focusField, setFocusField] = useState<'title' | 'price'>('title');
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'disabled'>('active');
  const [isSavingRow, setIsSavingRow] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // Add Custom Product Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('men');
  const [newSubcategory, setNewSubcategory] = useState('Featured Collection');
  const [newPrice, setNewPrice] = useState('1499');
  const [newSizesText, setNewSizesText] = useState('S, M, L, XL');
  const [newCoverImage, setNewCoverImage] = useState('');
  const [newColorRows, setNewColorRows] = useState<Array<{ color: string; image: string }>>([
    { color: 'Black', image: '' },
    { color: 'Navy Blue', image: '' }
  ]);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit Existing Product Color Variants Modal State
  const [colorModalProduct, setColorModalProduct] = useState<BazaarProduct | null>(null);
  const [editColorRows, setEditColorRows] = useState<Array<{ color: string; image: string }>>([]);
  const [isSavingColors, setIsSavingColors] = useState(false);

  const clientSupabaseReady = isSupabaseActive();
  const parsedSkus = useMemo(() => parseSkuInput(skuText), [skuText]);

  const loadProductsFromBackendAndSupabase = async () => {
    setIsLoadingProducts(true);
    try {
      const [apiRes, sbRes] = await Promise.all([
        adminFetch('/api/admin/products').then((r) => r.json()).catch(() => null),
        fetchAdminProductsFromSupabase().catch(() => ({ connected: false, products: [] }))
      ]);

      if (apiRes && apiRes.success) {
        setServerMeta({
          cjApiConfigured: Boolean(apiRes.cjApiConfigured),
          supabaseConfigured: Boolean(apiRes.supabaseConfigured || sbRes.connected)
        });
      } else {
        setServerMeta((prev) => ({
          ...prev,
          supabaseConfigured: Boolean(prev.supabaseConfigured || sbRes.connected)
        }));
      }

      const incomingApiProducts: BazaarProduct[] = Array.isArray(apiRes?.products)
        ? apiRes.products.map((p: BazaarProduct) => normalizeProductColorVariants(p))
        : [];
      const incomingSbProducts: BazaarProduct[] = Array.isArray(sbRes?.products)
        ? sbRes.products.map((p: BazaarProduct) => normalizeProductColorVariants(p))
        : [];

      if (incomingApiProducts.length > 0 || incomingSbProducts.length > 0) {
        onProductsChange((prev) => {
          const map = new Map<string, BazaarProduct>();
          prev.forEach((p) =>
            map.set(
              p.id,
              normalizeProductColorVariants({
                ...p,
                status: p.status || (p.inStock === false ? 'disabled' : 'active')
              })
            )
          );
          incomingApiProducts.forEach((p) => {
            const existing = map.get(p.id);
            map.set(
              p.id,
              normalizeProductColorVariants({
                ...(existing || {}),
                ...p,
                status: p.status || (p.inStock === false ? 'disabled' : 'active')
              })
            );
          });
          incomingSbProducts.forEach((p) => {
            const existing = map.get(p.id);
            map.set(
              p.id,
              normalizeProductColorVariants({
                ...(existing || {}),
                ...p,
                status: p.status || (p.inStock === false ? 'disabled' : 'active')
              })
            );
          });
          return Array.from(map.values());
        });
      }
    } finally {
      setIsLoadingProducts(false);
    }
  };

  useEffect(() => {
    loadProductsFromBackendAndSupabase();
  }, []);

  const normalizedProducts = useMemo(() => {
    return products.map((p) =>
      normalizeProductColorVariants({
        ...p,
        status: (p.status === 'disabled' || p.inStock === false ? 'disabled' : 'active') as 'active' | 'disabled'
      })
    );
  }, [products]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    normalizedProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [normalizedProducts]);

  const counts = useMemo(() => {
    let active = 0;
    let disabled = 0;
    let variants = 0;
    for (const p of normalizedProducts) {
      if (p.status === 'disabled') disabled++;
      else active++;
      variants += Array.isArray(p.variants) && p.variants.length > 0
        ? p.variants.length
        : (Array.isArray(p.sizes) ? p.sizes.length : 1);
    }
    return {
      total: normalizedProducts.length,
      active,
      disabled,
      variants
    };
  }, [normalizedProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedProducts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = `${p.title || ''} ${p.sku || ''} ${p.cjSku || ''} ${p.category || ''} ${p.subcategory || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [normalizedProducts, searchQuery, statusFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, categoryFilter]);

  const allFilteredSelected =
    paginatedProducts.length > 0 && paginatedProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAllPage = () => {
    const pageIds = paginatedProducts.map((p) => p.id);
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkImportCj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedSkus.length === 0) {
      setImportError('Paste at least one CJ Dropshipping SKU to import.');
      return;
    }

    setIsImporting(true);
    setImportError(null);
    setImportSummaryMsg(null);
    setImportResults(null);

    try {
      const customNumeric = Number(customPriceInr);
      const res = await adminFetch('/api/admin/products/import-cj', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skus: parsedSkus,
          markupMultiplier,
          usdToInr,
          ...(Number.isFinite(customNumeric) && customNumeric > 0
            ? { customPriceInr: Math.round(customNumeric) }
            : {})
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Import failed');
      }

      const rawImported: BazaarProduct[] = Array.isArray(data.products) ? data.products : [];
      const importedProducts: BazaarProduct[] = rawImported.map((p) => normalizeProductColorVariants(p));
      const resList: ImportSkuResult[] = Array.isArray(data.results) ? data.results : [];
      setImportResults(resList);
      setQuickPrices((prev) => {
        const next = { ...prev };
        resList.forEach((r) => {
          if (r.id && r.price) next[r.id] = String(r.price);
        });
        return next;
      });

      setServerMeta({
        cjApiConfigured: Boolean(data.cjApiConfigured),
        supabaseConfigured: Boolean(data.supabaseConfigured || clientSupabaseReady)
      });

      // Also sync to browser-side Supabase client if configured
      let clientSynced = false;
      if (importedProducts.length > 0 && clientSupabaseReady) {
        clientSynced = await bulkUpsertProductsToSupabase(
          importedProducts.map((p) => ({
            id: p.id,
            sku: p.sku,
            product_name: p.title,
            price: p.price,
            original_price: p.originalPrice,
            images_urls: p.images_urls || p.images || (p.image ? [p.image] : []),
            sizes: p.sizes || ['S', 'M', 'L', 'XL'],
            colors: p.colors || [],
            variants: p.variants || [],
            stock_quantity: p.stock_quantity ?? p.stockCount ?? 100,
            in_stock: p.status !== 'disabled',
            status: p.status || 'active',
            category: p.category,
            subcategory: p.subcategory,
            fabric: p.fabric,
            description: p.description,
            rating: p.rating,
            reviews_count: p.reviewsCount,
            cj_pid: p.cjPid ? String(p.cjPid) : null,
            retail_price_usd: p.retailPriceUSD
          }))
        );
      }

      if (importedProducts.length > 0) {
        onProductsChange((prev) => {
          const map = new Map<string, BazaarProduct>();
          importedProducts.forEach((p) =>
            map.set(p.id, normalizeProductColorVariants({ ...p, status: p.status || 'active' }))
          );
          prev.forEach((p) => {
            if (!map.has(p.id)) map.set(p.id, normalizeProductColorVariants(p));
          });
          return Array.from(map.values());
        });
      }

      const syncedToSupabase = Boolean(data.supabaseSynced || clientSynced);
      if (data.importedCount > 0) {
        const summary = `Imported ${data.importedCount} product(s)${syncedToSupabase ? ' and synced to Supabase' : ''}${data.failedCount > 0 ? ` (${data.failedCount} failed)` : ''}.`;
        setImportSummaryMsg(summary);
        onShowToast?.(summary);
        if (data.failedCount === 0) {
          setSkuText('');
        }
      } else {
        const firstNotice = resList.find((r) => r.notice)?.notice || 'No matching CJ products found.';
        setImportError(firstNotice);
      }
    } catch (err: any) {
      setImportError(err?.message || 'Unable to import SKUs.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleQuickPriceSave = async (productId: string, sku: string) => {
    const numericPrice = Math.round(Number(quickPrices[productId]));
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) return;

    setSavingQuickId(productId);
    try {
      await adminFetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ price: numericPrice })
      }).catch(() => null);

      if (clientSupabaseReady) {
        await updateProductInSupabase(productId, { price: numericPrice });
      }

      onProductsChange((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                price: numericPrice,
                originalPrice: Math.round(numericPrice * 1.45),
                updatedAt: new Date().toISOString()
              }
            : p
        )
      );

      setImportResults((prev) =>
        prev
          ? prev.map((r) => (r.id === productId ? { ...r, price: numericPrice } : r))
          : prev
      );

      onShowToast?.(`Price for ${sku} set to ₹${numericPrice.toLocaleString('en-IN')}`);
    } finally {
      setSavingQuickId(null);
    }
  };

  const startEditingRow = (
    product: BazaarProduct & { status: 'active' | 'disabled' },
    initialFocus: 'title' | 'price' = 'title'
  ) => {
    setEditingId(product.id);
    setFocusField(initialFocus);
    setEditTitle(product.title);
    setEditPrice(String(product.price));
    setEditStatus(product.status);
  };

  const cancelEditingRow = () => {
    setEditingId(null);
    setEditTitle('');
    setEditPrice('');
  };

  const saveEditingRow = async (product: BazaarProduct) => {
    const cleanTitle = editTitle.trim();
    const numericPrice = Math.max(1, Math.round(Number(editPrice) || product.price));
    if (!cleanTitle) return;

    setIsSavingRow(true);
    try {
      await adminFetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          price: numericPrice,
          status: editStatus
        })
      }).catch(() => null);

      if (clientSupabaseReady) {
        await updateProductInSupabase(product.id, {
          title: cleanTitle,
          price: numericPrice,
          status: editStatus
        });
      }

      onProductsChange((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? {
                ...p,
                title: cleanTitle,
                product_name: cleanTitle,
                price: numericPrice,
                status: editStatus,
                inStock: editStatus === 'active',
                stockStatus: editStatus === 'active' ? 'In Stock' : 'Out of Stock',
                updatedAt: new Date().toISOString()
              }
            : p
        )
      );

      setEditingId(null);
      onShowToast?.(`Updated ${product.sku || cleanTitle}`);
    } finally {
      setIsSavingRow(false);
    }
  };

  const handleToggleSingleStatus = async (product: BazaarProduct & { status: 'active' | 'disabled' }) => {
    const nextStatus: 'active' | 'disabled' = product.status === 'active' ? 'disabled' : 'active';

    onProductsChange((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              status: nextStatus,
              inStock: nextStatus === 'active',
              stockStatus: nextStatus === 'active' ? 'In Stock' : 'Out of Stock',
              updatedAt: new Date().toISOString()
            }
          : p
      )
    );

    await adminFetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus })
    }).catch(() => null);

    if (clientSupabaseReady) {
      await updateProductInSupabase(product.id, { status: nextStatus });
    }

    onShowToast?.(`${product.sku || product.title} ${nextStatus === 'active' ? 'enabled' : 'disabled'}`);
  };

  const handleBulkStatusChange = async (nextStatus: 'active' | 'disabled') => {
    if (selectedIds.length === 0) return;
    setIsBulkUpdating(true);
    const idSet = new Set(selectedIds);

    try {
      await adminFetch('/api/admin/products/bulk-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds, status: nextStatus })
      }).catch(() => null);

      if (clientSupabaseReady) {
        await bulkUpdateProductStatusInSupabase(selectedIds, nextStatus);
      }

      onProductsChange((prev) =>
        prev.map((p) =>
          idSet.has(p.id)
            ? {
                ...p,
                status: nextStatus,
                inStock: nextStatus === 'active',
                stockStatus: nextStatus === 'active' ? 'In Stock' : 'Out of Stock',
                updatedAt: new Date().toISOString()
              }
            : p
        )
      );

      onShowToast?.(
        `${selectedIds.length} product(s) ${nextStatus === 'active' ? 'enabled' : 'disabled'}`
      );
      setSelectedIds([]);
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleCreateCustomProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const cleanTitle = newTitle.trim();
    const numericPrice = Math.round(Number(newPrice));
    if (!cleanTitle) {
      setCreateError('Please enter a product title.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setCreateError('Please enter a valid selling price in ₹.');
      return;
    }

    const cleanedColorRows = newColorRows
      .map((r) => ({ color: r.color.trim(), image: r.image.trim() }))
      .filter((r) => r.color.length > 0);

    const cover = newCoverImage.trim() || cleanedColorRows.find((r) => r.image)?.image || '';
    if (!cover) {
      setCreateError('Provide a main cover image URL or at least one color variant image URL.');
      return;
    }

    const colors = cleanedColorRows.map((r) => r.color);
    const colorImages: Record<string, string> = {};
    const images: string[] = [cover];
    for (const r of cleanedColorRows) {
      const url = r.image || cover;
      colorImages[r.color] = url;
      if (url && !images.includes(url)) images.push(url);
    }

    const sizes = newSizesText
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setIsCreatingProduct(true);
    try {
      const res = await adminFetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          category: newCategory,
          subcategory: newSubcategory.trim() || 'Featured Collection',
          price: numericPrice,
          sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
          image: cover,
          images,
          colors,
          colorImages
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.product) {
        throw new Error(data.error || 'Failed to add product.');
      }

      const createdProduct = normalizeProductColorVariants(data.product as BazaarProduct);

      if (clientSupabaseReady) {
        await bulkUpsertProductsToSupabase([
          {
            id: createdProduct.id,
            sku: createdProduct.sku,
            product_name: createdProduct.title,
            price: createdProduct.price,
            original_price: createdProduct.originalPrice,
            images_urls: createdProduct.images_urls || createdProduct.images || [createdProduct.image],
            sizes: createdProduct.sizes || ['S', 'M', 'L', 'XL'],
            colors: createdProduct.colors || [],
            variants: createdProduct.variants || [],
            stock_quantity: createdProduct.stock_quantity ?? 120,
            in_stock: true,
            status: 'active',
            category: createdProduct.category,
            subcategory: createdProduct.subcategory,
            fabric: createdProduct.fabric,
            description: createdProduct.description,
            rating: createdProduct.rating,
            reviews_count: createdProduct.reviewsCount
          }
        ]);
      }

      onProductsChange((prev) => [createdProduct, ...prev.filter((p) => p.id !== createdProduct.id)]);
      onShowToast?.(`Added "${createdProduct.title}" with ${colors.length || 1} color variant(s)`);
      setIsAddModalOpen(false);
      setNewTitle('');
      setNewCoverImage('');
      setNewColorRows([
        { color: 'Black', image: '' },
        { color: 'Navy Blue', image: '' }
      ]);
    } catch (err: any) {
      setCreateError(err?.message || 'Unable to save product.');
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const openColorVariantsModal = (product: BazaarProduct) => {
    const available = getProductAvailableColors(product);
    setColorModalProduct(product);
    setEditColorRows(
      available.map((c) => ({
        color: c.name,
        image: c.image || product.image || ''
      }))
    );
  };

  const handleSaveColorVariants = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colorModalProduct) return;
    const validRows = editColorRows
      .map((r) => ({ color: r.color.trim(), image: r.image.trim() }))
      .filter((r) => r.color.length > 0);
    if (validRows.length === 0) return;

    const colors = validRows.map((r) => r.color);
    const colorImages: Record<string, string> = {};
    const gallery: string[] = [];
    for (const row of validRows) {
      const resolvedUrl = row.image || colorModalProduct.image;
      if (resolvedUrl) {
        colorImages[row.color] = resolvedUrl;
        if (!gallery.includes(resolvedUrl)) gallery.push(resolvedUrl);
      }
    }
    const existingImages = Array.isArray(colorModalProduct.images) ? colorModalProduct.images : [];
    existingImages.forEach((u) => {
      if (u && !gallery.includes(u)) gallery.push(u);
    });

    const normalizedUpdated = normalizeProductColorVariants({
      ...colorModalProduct,
      image: gallery[0] || colorModalProduct.image,
      images: gallery,
      images_urls: gallery,
      colors,
      colorImages
    });

    setIsSavingColors(true);
    try {
      await adminFetch(`/api/admin/products/${encodeURIComponent(colorModalProduct.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colors: normalizedUpdated.colors,
          colorImages: normalizedUpdated.colorImages,
          images: normalizedUpdated.images,
          image: normalizedUpdated.image
        })
      }).catch(() => null);

      if (clientSupabaseReady) {
        await updateProductInSupabase(colorModalProduct.id, {
          colors: normalizedUpdated.colors,
          colorImages: normalizedUpdated.colorImages,
          images: normalizedUpdated.images
        });
      }

      onProductsChange((prev) =>
        prev.map((p) => (p.id === colorModalProduct.id ? normalizedUpdated : p))
      );

      onShowToast?.(`Updated color variants for ${colorModalProduct.title}`);
      setColorModalProduct(null);
    } finally {
      setIsSavingColors(false);
    }
  };

  const showConfigNotice = !serverMeta.cjApiConfigured || (!serverMeta.supabaseConfigured && !clientSupabaseReady);

  const innerContent = (
    <div className={embedded ? 'space-y-6' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6'}>
        {/* Metrics Summary Row */}
        <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500 block">Total Products</span>
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1 block">
              {counts.total}
            </span>
          </div>
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500 block">Active in Store</span>
            <span className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1 block">
              {counts.active}
            </span>
          </div>
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500 block">Disabled</span>
            <span className="text-2xl font-semibold text-slate-600 font-mono tabular-nums mt-1 block">
              {counts.disabled}
            </span>
          </div>
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500 block">Total Variants</span>
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1 block">
              {counts.variants}
            </span>
          </div>
        </section>

        {/* Environment Integration Notice */}
        {showConfigNotice && (
          <section className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="font-semibold text-slate-900">Integration Status: </span>
              {!serverMeta.cjApiConfigured && (
                <span>
                  Add your <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-800">CJ_API_KEY</code> in Admin Settings (or Secrets) to import live outfits directly from CJ Dropshipping.{' '}
                </span>
              )}
              {!serverMeta.supabaseConfigured && !clientSupabaseReady && (
                <span>
                  Configure <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-800">SUPABASE_URL</code> &{' '}
                  <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-800">SUPABASE_KEY</code> for cloud sync.
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-slate-500 font-mono whitespace-nowrap">
                CJ API: {serverMeta.cjApiConfigured ? 'Connected' : 'Not Connected'} · Supabase: {serverMeta.supabaseConfigured || clientSupabaseReady ? 'Connected' : 'Local Store'}
              </div>
              {!serverMeta.cjApiConfigured && onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Add CJ Key</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Bulk CJ Dropshipping SKU Importer */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Bulk Import CJ Dropshipping SKUs
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Paste CJ Product SKU, Variant SKU, PID, or CJ product link. Exact title, photos, variants, and prices sync automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSkuText('CJMJ247124206FU\nCJDS215057105EV\nCJCS247123901AQ')
              }
              className="text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer self-start sm:self-auto whitespace-nowrap"
            >
              Load Sample SKUs
            </button>
          </div>

          <form onSubmit={handleBulkImportCj} className="space-y-3">
            <textarea
              rows={4}
              value={skuText}
              onChange={(e) => setSkuText(e.target.value)}
              placeholder={'Paste CJ Product SKU, Variant SKU, or CJ link (one per line), e.g.\nCJXX235415701AZ\nCJYD222410005EV'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-slate-900 focus:outline-none p-3 text-xs font-mono text-slate-900 placeholder:text-slate-400"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="font-mono tabular-nums">
                  {parsedSkus.length} SKU{parsedSkus.length === 1 ? '' : 's'} detected
                </span>

                <label className="inline-flex items-center gap-1.5">
                  <span className="text-slate-500">Markup:</span>
                  <select
                    value={markupMultiplier}
                    onChange={(e) => setMarkupMultiplier(Number(e.target.value))}
                    className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white text-slate-800 font-mono"
                  >
                    <option value={1}>1.0x (CJ Price)</option>
                    <option value={1.25}>1.25x (+25%)</option>
                    <option value={1.5}>1.5x (+50%)</option>
                    <option value={2}>2.0x (2x)</option>
                    <option value={2.5}>2.5x (2.5x)</option>
                    <option value={3}>3.0x (3x)</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5">
                  <span className="text-slate-500">USD Rate:</span>
                  <input
                    type="number"
                    min={50}
                    max={150}
                    value={usdToInr}
                    onChange={(e) => setUsdToInr(Number(e.target.value) || 87)}
                    className="w-16 border border-slate-200 rounded-md px-2 py-1 text-xs bg-white text-slate-800 font-mono tabular-nums"
                  />
                </label>

                <label className="inline-flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-slate-500">Set Price (₹):</span>
                  <input
                    type="number"
                    min={1}
                    value={customPriceInr}
                    onChange={(e) => setCustomPriceInr(e.target.value)}
                    placeholder="Auto (or e.g. 1499)"
                    className="w-36 border border-slate-200 rounded-md px-2.5 py-1 text-xs bg-white text-slate-900 font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={isImporting || parsedSkus.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isImporting ? `Importing ${parsedSkus.length} SKU(s)...` : 'Import'}</span>
              </button>
            </div>
          </form>

          {importError && (
            <div className="border border-rose-200 bg-rose-50 text-rose-900 rounded-lg px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>{importError}</span>
              {!serverMeta.cjApiConfigured && onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-800 hover:bg-rose-900 text-white font-medium cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3 h-3" />
                  <span>Open Settings</span>
                </button>
              )}
            </div>
          )}

          {importSummaryMsg && (
            <div className="border border-emerald-200 bg-emerald-50 text-emerald-900 rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{importSummaryMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportSummaryMsg(null);
                  setImportResults(null);
                }}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {importResults && importResults.length > 0 && (
            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Outfit</th>
                    <th className="py-2 px-3 font-medium">SKU</th>
                    <th className="py-2 px-3 font-medium">CJ Cost</th>
                    <th className="py-2 px-3 font-medium">Set Selling Price (₹)</th>
                    <th className="py-2 px-3 font-medium text-right">Variants</th>
                    <th className="py-2 px-3 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {importResults.map((r, idx) => {
                    const rowKey = r.id || `${r.sku}-${idx}`;
                    const quickVal = r.id ? quickPrices[r.id] ?? String(r.price || '') : '';
                    return (
                      <tr key={rowKey}>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2.5">
                            <ProductThumbnail src={r.image} alt={r.title || r.sku} />
                            <span className="text-slate-900 font-medium truncate max-w-[220px]">
                              {r.title || '—'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-800 whitespace-nowrap">
                          {r.sku}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {r.retailPriceUSD ? `$${r.retailPriceUSD.toFixed(2)}` : '—'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {r.success && r.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <div className="relative">
                                <IndianRupee className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="number"
                                  min={1}
                                  value={quickVal}
                                  onChange={(e) =>
                                    setQuickPrices((prev) => ({
                                      ...prev,
                                      [r.id!]: e.target.value
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleQuickPriceSave(r.id!, r.sku);
                                    }
                                  }}
                                  className="w-24 pl-6 pr-2 py-1 border border-slate-200 rounded-md bg-white text-slate-900 font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                                />
                              </div>
                              <button
                                type="button"
                                disabled={savingQuickId === r.id}
                                onClick={() => handleQuickPriceSave(r.id!, r.sku)}
                                title="Save outfit selling price"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3 h-3" />
                                <span>{savingQuickId === r.id ? '...' : 'Set'}</span>
                              </button>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                          {r.variantsCount ?? 0}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {r.success ? (
                            <span className="text-emerald-700 font-medium">
                              Imported{r.notice ? ` · ${r.notice}` : ''}
                            </span>
                          ) : (
                            <span className="text-rose-700 font-medium">{r.notice || 'Failed'}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* All Products Table with Search, Filter & Bulk Enable/Disable */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Search & Filter Toolbar */}
          <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products by title, SKU, or category..."
                className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:border-slate-900 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Add Product Button */}
              <button
                type="button"
                onClick={() => {
                  setCreateError(null);
                  setIsAddModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>

              {/* Segmented Status Filter */}
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/60">
                {(
                  [
                    { id: 'all', label: `All (${counts.total})` },
                    { id: 'active', label: `Active (${counts.active})` },
                    { id: 'disabled', label: `Disabled (${counts.disabled})` }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                      statusFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Category Filter */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:border-slate-900"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bulk Enable / Disable Toolbar */}
          {selectedIds.length > 0 && (
            <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-medium font-mono tabular-nums">
                {selectedIds.length} product{selectedIds.length === 1 ? '' : 's'} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={() => handleBulkStatusChange('active')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Enable Selected</span>
                </button>
                <button
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={() => handleBulkStatusChange('disabled')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-white font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>Disable Selected</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1.5 text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Product Data Table */}
          {isLoadingProducts && normalizedProducts.length === 0 ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-11 bg-slate-100 rounded-md animate-pulse" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">No matching products found</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Adjust your search or status filter, or paste CJ Dropshipping SKUs above to import new products.
              </p>
              {(searchQuery || statusFilter !== 'all' || categoryFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setCategoryFilter('all');
                  }}
                  className="mt-2 px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllPage}
                        aria-label="Select all visible products"
                        className="w-4 h-4 rounded border-slate-300 text-slate-900 cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-3 font-medium">Product</th>
                    <th className="py-2.5 px-3 font-medium">SKU</th>
                    <th className="py-2.5 px-3 font-medium">Category</th>
                    <th className="py-2.5 px-3 font-medium text-right">Price (INR)</th>
                    <th className="py-2.5 px-3 font-medium text-right">Variants</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 pr-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedProducts.map((product) => {
                    const isSelected = selectedIds.includes(product.id);
                    const isEditing = editingId === product.id;
                    const variantCount =
                      Array.isArray(product.variants) && product.variants.length > 0
                        ? product.variants.length
                        : (Array.isArray(product.sizes) ? product.sizes.length : 1);

                    return (
                      <tr
                        key={product.id}
                        className={`hover:bg-slate-50/90 transition-colors ${
                          isSelected ? 'bg-slate-50' : ''
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-2 align-middle">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(product.id)}
                            aria-label={`Select ${product.title}`}
                            className="w-4 h-4 rounded border-slate-300 text-slate-900 cursor-pointer"
                          />
                        </td>

                        <td className="py-2.5 px-3 align-middle min-w-[260px] max-w-sm">
                          <div className="flex items-center gap-3">
                            <ProductThumbnail src={product.image} alt={product.title} />
                            {isEditing ? (
                              <input
                                type="text"
                                autoFocus={focusField === 'title'}
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    saveEditingRow(product);
                                  } else if (e.key === 'Escape') {
                                    cancelEditingRow();
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:border-slate-900 focus:outline-none text-slate-900 font-medium"
                              />
                            ) : (
                              <div className="min-w-0">
                                  <div className="font-medium text-slate-900 truncate">
                                    {product.title}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[11px] text-slate-500 truncate">
                                      {product.subcategory || 'General'}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0" title="Configured color variants">
                                      {getProductAvailableColors(product)
                                        .slice(0, 5)
                                        .map((col) => (
                                          <span
                                            key={col.name}
                                            className="w-2.5 h-2.5 rounded-full border border-slate-300 inline-block"
                                            style={{ backgroundColor: col.hex }}
                                            title={`${col.name}${col.hasDistinctImage ? ' (photo linked)' : ''}`}
                                          />
                                        ))}
                                      <span className="text-[10px] font-mono text-slate-500">
                                        {getProductAvailableColors(product).length}c
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>

                        <td className="py-2.5 px-3 align-middle font-mono text-slate-600 whitespace-nowrap">
                          {product.sku || product.cjSku || product.id}
                        </td>

                        <td className="py-2.5 px-3 align-middle text-slate-600 whitespace-nowrap">
                          {product.category}
                        </td>

                        <td className="py-2.5 px-3 align-middle text-right font-mono tabular-nums whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="number"
                              min={1}
                              autoFocus={focusField === 'price'}
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEditingRow(product);
                                } else if (e.key === 'Escape') {
                                  cancelEditingRow();
                                }
                              }}
                              className="w-24 px-2 py-1 text-xs text-right border border-slate-300 rounded-md bg-white focus:border-slate-900 focus:outline-none font-mono tabular-nums"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditingRow(product, 'price')}
                              title="Click to set outfit selling price (₹)"
                              aria-label={`Set price for ${product.title}`}
                              className="inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-slate-700 px-2 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <span>₹{Number(product.price || 0).toLocaleString('en-IN')}</span>
                              <IndianRupee className="w-3 h-3 text-slate-400" />
                            </button>
                          )}
                        </td>

                        <td className="py-2.5 px-3 align-middle text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {variantCount}
                        </td>

                        <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as 'active' | 'disabled')}
                              className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:border-slate-900"
                            >
                              <option value="active">Active</option>
                              <option value="disabled">Disabled</option>
                            </select>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleSingleStatus(product)}
                              title="Click to toggle product status"
                              className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                product.status === 'active'
                                  ? 'text-emerald-700 hover:text-emerald-800'
                                  : 'text-slate-500 hover:text-slate-700'
                              }`}
                            >
                              {product.status === 'active' ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Active</span>
                                </>
                              ) : (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Disabled</span>
                                </>
                              )}
                            </button>
                          )}
                        </td>

                        <td className="py-2.5 pl-3 pr-4 align-middle text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isSavingRow}
                                onClick={() => saveEditingRow(product)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditingRow}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                <span>Cancel</span>
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openColorVariantsModal(product)}
                                title="View or edit color variant photos"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                              >
                                <Palette className="w-3 h-3" />
                                <span>Colors</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditingRow(product)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {filteredProducts.length > 0 && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredProducts.length)} of {filteredProducts.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Add Custom Product Modal (Auto Color Variant Sync) */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Add New Product</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Color variants automatically map swatches to their photos across storefront cards & detail modals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateCustomProduct} className="p-5 space-y-4 text-xs">
                {createError && (
                  <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                    {createError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="sm:col-span-2 block">
                    <span className="font-medium text-slate-700 block mb-1">Product Title *</span>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Slim Fit Non-Iron Oxford Shirt"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none text-slate-900"
                    />
                  </label>

                  <label className="block">
                    <span className="font-medium text-slate-700 block mb-1">Category</span>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:border-slate-900 focus:outline-none text-slate-900"
                    >
                      <option value="men">Men</option>
                      <option value="women_western">Women Western</option>
                      <option value="ethnic">Ethnic & Bridal</option>
                      <option value="footwear">Footwear & Shoes</option>
                      <option value="kids">Kids</option>
                      <option value="accessories">Accessories</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="font-medium text-slate-700 block mb-1">Selling Price (₹) *</span>
                    <input
                      type="number"
                      min={1}
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none text-slate-900 font-mono"
                    />
                  </label>

                  <label className="block">
                    <span className="font-medium text-slate-700 block mb-1">Subcategory</span>
                    <input
                      type="text"
                      value={newSubcategory}
                      onChange={(e) => setNewSubcategory(e.target.value)}
                      placeholder="Shirts, Jeans, Tracksuits..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none text-slate-900"
                    />
                  </label>

                  <label className="block">
                    <span className="font-medium text-slate-700 block mb-1">Sizes (comma separated)</span>
                    <input
                      type="text"
                      value={newSizesText}
                      onChange={(e) => setNewSizesText(e.target.value)}
                      placeholder="S, M, L, XL"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none text-slate-900"
                    />
                  </label>

                  <label className="sm:col-span-2 block">
                    <span className="font-medium text-slate-700 block mb-1">Default Cover Image URL</span>
                    <input
                      type="url"
                      value={newCoverImage}
                      onChange={(e) => setNewCoverImage(e.target.value)}
                      placeholder="https://... (optional if each color row below has an image URL)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none text-slate-900 font-mono"
                    />
                  </label>
                </div>

                <div className="space-y-2 border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Color Variants & Images</span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewColorRows((prev) => [...prev, { color: '', image: '' }])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Color</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {newColorRows.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.color}
                          onChange={(e) =>
                            setNewColorRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, color: e.target.value } : item))
                            )
                          }
                          placeholder="Color (e.g. Sky Blue)"
                          className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none"
                        />
                        <input
                          type="url"
                          value={row.image}
                          onChange={(e) =>
                            setNewColorRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, image: e.target.value } : item))
                            )
                          }
                          placeholder="Variant photo URL (https://...)"
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none font-mono"
                        />
                        {newColorRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewColorRows((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remove color"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingProduct}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isCreatingProduct ? 'Saving...' : 'Create Product'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Color Variants Editor Modal for Any Existing Product */}
        {colorModalProduct && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    Color Variants · {colorModalProduct.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Link any color swatch directly to its corresponding product photo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setColorModalProduct(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveColorVariants} className="p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">
                    {editColorRows.length} Color Option(s)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditColorRows((prev) => [
                        ...prev,
                        { color: '', image: colorModalProduct.image || '' }
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Color</span>
                  </button>
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {editColorRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <ProductThumbnail src={row.image || colorModalProduct.image} alt={row.color || 'Variant'} />
                      <input
                        type="text"
                        value={row.color}
                        onChange={(e) =>
                          setEditColorRows((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, color: e.target.value } : item))
                          )
                        }
                        placeholder="Color Name"
                        className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none"
                      />
                      <input
                        type="url"
                        value={row.image}
                        onChange={(e) =>
                          setEditColorRows((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, image: e.target.value } : item))
                          )
                        }
                        placeholder="https://..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none font-mono"
                      />
                      {editColorRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditColorRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove color"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setColorModalProduct(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingColors}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isSavingColors ? 'Saving...' : 'Save Color Variants'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <button
              onClick={onBackToStorefront}
              className="text-slate-500 hover:text-slate-900 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Store
            </button>
            <span className="text-slate-300">/</span>
            <h1 className="font-semibold text-slate-900 truncate">
              Admin Product Management
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadProductsFromBackendAndSupabase}
              disabled={isLoadingProducts}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingProducts ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Storefront</span>
            </button>
          </div>
        </div>
      </header>
      <main>{innerContent}</main>
    </div>
  );
};
