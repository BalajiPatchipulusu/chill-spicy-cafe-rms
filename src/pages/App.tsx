
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, ChefHat, CircleDollarSign, ClipboardList,
  Clock3, CreditCard, LayoutDashboard, LogOut, Menu, Package,
  Plus, Search, Settings, ShoppingBag, ShoppingCart, TrendingUp,
  Users, X, Minus, Trash2, RefreshCw, Pencil, Power, Armchair,
  Truck, FileText, CheckCircle2, Ban,
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type Profile = {
  user_id: string
  full_name: string
  restaurant_id: string
  role_key: string
  role_name: string
  permissions: string[]
}

type Category = {
  id: string
  name: string
  description?: string | null
  sort_order?: number
  is_active?: boolean
}

type Variant = {
  id: string
  menu_item_id?: string
  variant_name: string
  price: number
  is_active?: boolean
}

type MenuItem = {
  id: string
  category_id: string
  name: string
  description?: string | null
  base_price: number
  is_available: boolean
  is_active?: boolean
  variants: Variant[]
}

type DiningTable = {
  id: string
  table_number: string
  capacity?: number
  section_name?: string | null
  is_active?: boolean
}

type QrAccount = {
  id: string
  display_name: string
}

type CartItem = {
  menuItemId: string
  name: string
  quantity: number
  unitPrice: number
  variantName: string | null
  variantId: string | null
}

type OrderType = 'dine_in' | 'takeaway' | 'delivery'
type PaymentMethod = 'cash' | 'upi'

const navItems = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'POS & Billing', icon: ShoppingCart },
  { label: 'Orders', icon: ClipboardList },
  { label: 'Tables', icon: ChefHat },
  { label: 'Menu Management', icon: ShoppingBag },
  { label: 'Inventory', icon: Package },
  { label: 'Purchases', icon: CreditCard },
  { label: 'Expenses', icon: CircleDollarSign },
  { label: 'Staff & Access', icon: Users },
  { label: 'Reports', icon: Activity },
  { label: 'Settings', icon: Settings },
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value)
}

/* -------------------------------------------------------------------------- */
/* USER PROFILE AND PERMISSIONS                                               */
/* -------------------------------------------------------------------------- */

async function loadUserProfile(userId: string): Promise<Profile> {
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data: membership, error: membershipError } = await supabase
    .from('restaurant_memberships')
    .select('status, restaurant_id, role_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (membershipError) throw membershipError

  if (
    !membership ||
    membership.status !== 'approved' ||
    !membership.restaurant_id ||
    !membership.role_id
  ) {
    throw new Error('Your account is awaiting administrator approval.')
  }

  const { data: role, error: roleError } = await supabase
    .from('roles')
    .select('role_key, role_name')
    .eq('id', membership.role_id)
    .single()

  if (roleError) throw roleError

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', userId)
    .maybeSingle()

  if (profileError) throw profileError

  const { data: rolePermissions, error: rolePermissionsError } =
    await supabase
      .from('role_permissions')
      .select('permission_id')
      .eq('role_id', membership.role_id)

  if (rolePermissionsError) throw rolePermissionsError

  const permissionIds = (rolePermissions ?? []).map(
    item => item.permission_id
  )

  let permissions: string[] = []

  if (permissionIds.length > 0) {
    const { data: permissionRows, error: permissionError } =
      await supabase
        .from('permissions')
        .select('permission_key')
        .in('id', permissionIds)

    if (permissionError) throw permissionError

    permissions = (permissionRows ?? []).map(
      item => item.permission_key
    )
  }

  return {
    user_id: userId,
    full_name: profileData?.full_name || 'Workspace member',
    restaurant_id: membership.restaurant_id,
    role_key: role.role_key,
    role_name: role.role_name,
    permissions,
  }
}

function hasPermission(profile: Profile, permission: string) {
  return profile.permissions.includes(permission)
}

/* -------------------------------------------------------------------------- */
/* AUTHENTICATION                                                             */
/* -------------------------------------------------------------------------- */

function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (profile: Profile) => void
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMessage('')

    if (!supabase) {
      setMessage('Supabase is not configured. Check your .env file.')
      return
    }

    setBusy(true)

    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        })

        if (error) throw error

        setMessage(
          'Registration submitted. Verify your email and wait for administrator approval.'
        )
        return
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) throw error

      try {
        const nextProfile = await loadUserProfile(data.user.id)
        onAuthenticated(nextProfile)
      } catch (profileError) {
        await supabase.auth.signOut()
        throw profileError
      }
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Something went wrong.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-brand">
        <div className="brand-mark large"><ChefHat size={30} /></div>
        <span className="eyebrow">RESTAURANT MANAGEMENT</span>
        <h1>Chill <em>&</em><br />Spicy Cafe</h1>
        <p>
          One place to manage orders, billing, inventory and your business
          performance.
        </p>
        <div className="auth-footnote">
          Built for the people behind every great plate.
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">WELCOME</span>
          <h2>
            {mode === 'login'
              ? 'Sign in to your workspace'
              : 'Request an account'}
          </h2>
          <p className="muted">
            {mode === 'login'
              ? 'Enter your credentials to continue.'
              : 'Your account needs admin approval before access is granted.'}
          </p>

          <form onSubmit={submit}>
            {mode === 'register' && (
              <label>
                Full name
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  placeholder="Your full name"
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={8}
                required
                placeholder="At least 8 characters"
              />
            </label>

            {message && <div className="notice">{message}</div>}

            <button className="primary-btn full" disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Submit registration'}
            </button>
          </form>

          <div className="auth-switch">
            {mode === 'login' ? 'New employee?' : 'Already have an account?'}{' '}
            <button
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login')
                setMessage('')
              }}
            >
              {mode === 'login' ? 'Register here' : 'Sign in'}
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="demo-note">
              Supabase connection is not configured.
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

/* -------------------------------------------------------------------------- */
/* MENU MANAGEMENT                                                            */
/* -------------------------------------------------------------------------- */

function MenuManagement({
  profile,
}: {
  profile: Profile
}) {
  const canManage = hasPermission(profile, 'menu.manage')
  const canDeactivate = hasPermission(profile, 'menu.deactivate')

  const [categories, setCategories] = useState<Category[]>([])
  const [items, setItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [categoryName, setCategoryName] = useState('')
  const [categoryDescription, setCategoryDescription] = useState('')
  const [editingCategory, setEditingCategory] = useState<string | null>(null)

  const [itemName, setItemName] = useState('')
  const [itemDescription, setItemDescription] = useState('')
  const [itemCategory, setItemCategory] = useState('')
  const [itemPrice, setItemPrice] = useState('')
  const [editingItem, setEditingItem] = useState<string | null>(null)
  const [itemAvailable, setItemAvailable] = useState(true)

  const [variantItemId, setVariantItemId] = useState('')
  const [variantName, setVariantName] = useState('')
  const [variantPrice, setVariantPrice] = useState('')
  const [editingVariant, setEditingVariant] = useState<string | null>(null)

  const [showInactive, setShowInactive] = useState(false)

  async function loadMenu() {
    if (!supabase || !profile.restaurant_id) return

    setLoading(true)
    setError('')

    try {
      const [categoryResult, itemResult, variantResult] = await Promise.all([
        supabase
          .from('menu_categories')
          .select('*')
          .eq('restaurant_id', profile.restaurant_id)
          .order('sort_order'),

        supabase
          .from('menu_items')
          .select('*')
          .eq('restaurant_id', profile.restaurant_id)
          .order('name'),

        supabase
          .from('item_variants')
          .select('*')
          .eq('restaurant_id', profile.restaurant_id)
          .order('variant_name'),
      ])

      if (categoryResult.error) throw categoryResult.error
      if (itemResult.error) throw itemResult.error
      if (variantResult.error) throw variantResult.error

      const variants = variantResult.data ?? []

      setCategories(categoryResult.data ?? [])
      setItems(
        (itemResult.data ?? []).map(item => ({
          ...item,
          base_price: Number(item.base_price),
          variants: variants
            .filter(v => v.menu_item_id === item.id)
            .map(v => ({
              ...v,
              price: Number(v.price),
            })),
        }))
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load menu.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMenu()
  }, [profile.restaurant_id])

  function resetCategoryForm() {
    setCategoryName('')
    setCategoryDescription('')
    setEditingCategory(null)
  }

  async function saveCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        restaurant_id: profile.restaurant_id,
        name: categoryName.trim(),
        description: categoryDescription.trim() || null,
      }

      const result = editingCategory
        ? await supabase
            .from('menu_categories')
            .update(payload)
            .eq('id', editingCategory)
            .eq('restaurant_id', profile.restaurant_id)
        : await supabase
            .from('menu_categories')
            .insert(payload)

      if (result.error) throw result.error

      setMessage(editingCategory ? 'Category updated.' : 'Category added.')
      resetCategoryForm()
      await loadMenu()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.')
    } finally {
      setBusy(false)
    }
  }

  function startEditCategory(category: Category) {
    setEditingCategory(category.id)
    setCategoryName(category.name)
    setCategoryDescription(category.description ?? '')
  }

  async function deactivateCategory(category: Category) {
    if (!supabase || !canDeactivate) return
    if (!window.confirm(`Deactivate category "${category.name}"?`)) return

    setError('')
    setMessage('')

    const { error } = await supabase
      .from('menu_categories')
      .update({ is_active: false })
      .eq('id', category.id)
      .eq('restaurant_id', profile.restaurant_id)

    if (error) {
      setError(error.message)
      return
    }

    setMessage('Category deactivated.')
    await loadMenu()
  }

  function resetItemForm() {
    setItemName('')
    setItemDescription('')
    setItemCategory('')
    setItemPrice('')
    setItemAvailable(true)
    setEditingItem(null)
  }

  async function saveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    const price = Number(itemPrice)

    if (!itemCategory) {
      setError('Please select a category.')
      return
    }

    if (!Number.isFinite(price) || price < 0) {
      setError('Enter a valid item price.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        restaurant_id: profile.restaurant_id,
        category_id: itemCategory,
        name: itemName.trim(),
        description: itemDescription.trim() || null,
        base_price: price,
        is_available: itemAvailable,
      }

      const result = editingItem
        ? await supabase
            .from('menu_items')
            .update(payload)
            .eq('id', editingItem)
            .eq('restaurant_id', profile.restaurant_id)
        : await supabase
            .from('menu_items')
            .insert(payload)

      if (result.error) throw result.error

      setMessage(editingItem ? 'Menu item updated.' : 'Menu item added.')
      resetItemForm()
      await loadMenu()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save menu item.')
    } finally {
      setBusy(false)
    }
  }

  function startEditItem(item: MenuItem) {
    setEditingItem(item.id)
    setItemName(item.name)
    setItemDescription(item.description ?? '')
    setItemCategory(item.category_id)
    setItemPrice(String(item.base_price))
    setItemAvailable(item.is_available)
  }

  async function deactivateItem(item: MenuItem) {
    if (!supabase || !canDeactivate) return
    if (!window.confirm(`Deactivate "${item.name}"?`)) return

    const { error } = await supabase
      .from('menu_items')
      .update({ is_active: false })
      .eq('id', item.id)
      .eq('restaurant_id', profile.restaurant_id)

    if (error) {
      setError(error.message)
      return
    }

    setMessage('Menu item deactivated.')
    await loadMenu()
  }

  async function saveVariant(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    const price = Number(variantPrice)

    if (!variantItemId) {
      setError('Select a menu item for this variant.')
      return
    }

    if (!Number.isFinite(price) || price < 0) {
      setError('Enter a valid variant price.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        restaurant_id: profile.restaurant_id,
        menu_item_id: variantItemId,
        variant_name: variantName.trim(),
        price,
      }

      const result = editingVariant
        ? await supabase
            .from('item_variants')
            .update(payload)
            .eq('id', editingVariant)
            .eq('restaurant_id', profile.restaurant_id)
        : await supabase
            .from('item_variants')
            .insert(payload)

      if (result.error) throw result.error

      setMessage(editingVariant ? 'Variant updated.' : 'Variant added.')
      setVariantName('')
      setVariantPrice('')
      setVariantItemId('')
      setEditingVariant(null)
      await loadMenu()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save variant.')
    } finally {
      setBusy(false)
    }
  }

  async function deactivateVariant(variant: Variant) {
    if (!supabase || !canDeactivate) return
    if (!window.confirm(`Deactivate variant "${variant.variant_name}"?`)) return

    const { error } = await supabase
      .from('item_variants')
      .update({ is_active: false })
      .eq('id', variant.id)
      .eq('restaurant_id', profile.restaurant_id)

    if (error) {
      setError(error.message)
      return
    }

    setMessage('Variant deactivated.')
    await loadMenu()
  }

  const visibleCategories = categories.filter(
    c => showInactive || c.is_active
  )

  const visibleItems = items.filter(
    item => showInactive || item.is_active
  )

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">MENU CONFIGURATION</span>
          <h1>Menu Management</h1>
          <p className="muted">
            Manage categories, food items, prices and variants.
          </p>
        </div>
        <button className="secondary-btn" onClick={loadMenu}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      {!canManage && (
        <div className="notice error-notice">
          You do not have permission to manage the menu.
        </div>
      )}

      <label className="inactive-toggle">
        <input
          type="checkbox"
          checked={showInactive}
          onChange={e => setShowInactive(e.target.checked)}
        />
        Show inactive records
      </label>

      {loading ? (
        <div className="panel management-empty">Loading menu data…</div>
      ) : (
        <>
          <div className="management-grid">
            <section className="panel management-panel">
              <div className="management-panel-heading">
                <div>
                  <h2>{editingCategory ? 'Edit category' : 'Add category'}</h2>
                  <p className="muted">Create menu sections such as Biryanis or Drinks.</p>
                </div>
                <ShoppingBag size={20} />
              </div>

              <form className="management-form" onSubmit={saveCategory}>
                <label>
                  Category name *
                  <input
                    value={categoryName}
                    onChange={e => setCategoryName(e.target.value)}
                    required
                    disabled={!canManage}
                    placeholder="e.g. Biryanis"
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={categoryDescription}
                    onChange={e => setCategoryDescription(e.target.value)}
                    disabled={!canManage}
                    placeholder="Optional description"
                    rows={2}
                  />
                </label>
                <div className="form-actions">
                  <button className="primary-btn" disabled={!canManage || busy}>
                    {editingCategory ? 'Update category' : 'Add category'}
                  </button>
                  {editingCategory && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={resetCategoryForm}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="management-list">
                <h3>Categories ({visibleCategories.length})</h3>
                {visibleCategories.map(category => (
                  <div className="management-list-row" key={category.id}>
                    <div>
                      <strong>{category.name}</strong>
                      <small>
                        {category.is_active ? 'Active' : 'Inactive'}
                        {category.description ? ` · ${category.description}` : ''}
                      </small>
                    </div>
                    <div className="row-actions">
                      {category.is_active && (
                        <button
                          className="small-icon-btn"
                          title="Edit category"
                          onClick={() => startEditCategory(category)}
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                      {category.is_active && canDeactivate && (
                        <button
                          className="small-icon-btn danger-icon"
                          title="Deactivate category"
                          onClick={() => deactivateCategory(category)}
                        >
                          <Power size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {visibleCategories.length === 0 && (
                  <p className="management-empty">No categories found.</p>
                )}
              </div>
            </section>

            <section className="panel management-panel">
              <div className="management-panel-heading">
                <div>
                  <h2>{editingItem ? 'Edit menu item' : 'Add menu item'}</h2>
                  <p className="muted">Set item details and selling price.</p>
                </div>
                <ChefHat size={20} />
              </div>

              <form className="management-form" onSubmit={saveItem}>
                <label>
                  Item name *
                  <input
                    value={itemName}
                    onChange={e => setItemName(e.target.value)}
                    required
                    disabled={!canManage}
                    placeholder="e.g. Chicken Biryani"
                  />
                </label>
                <label>
                  Category *
                  <select
                    value={itemCategory}
                    onChange={e => setItemCategory(e.target.value)}
                    required
                    disabled={!canManage}
                  >
                    <option value="">Select category</option>
                    {categories.filter(c => c.is_active).map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Base price (₹) *
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={itemPrice}
                    onChange={e => setItemPrice(e.target.value)}
                    required
                    disabled={!canManage}
                    placeholder="0.00"
                  />
                </label>
                <label>
                  Description
                  <textarea
                    rows={2}
                    value={itemDescription}
                    onChange={e => setItemDescription(e.target.value)}
                    disabled={!canManage}
                    placeholder="Optional item description"
                  />
                </label>
                <label className="inline-checkbox">
                  <input
                    type="checkbox"
                    checked={itemAvailable}
                    onChange={e => setItemAvailable(e.target.checked)}
                    disabled={!canManage}
                  />
                  Available for ordering
                </label>
                <div className="form-actions">
                  <button className="primary-btn" disabled={!canManage || busy}>
                    {editingItem ? 'Update item' : 'Add item'}
                  </button>
                  {editingItem && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={resetItemForm}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </section>
          </div>

          <section className="panel management-panel management-wide">
            <div className="management-panel-heading">
              <div>
                <h2>Menu items</h2>
                <p className="muted">
                  {visibleItems.length} items · Manage selling prices and availability.
                </p>
              </div>
              <ShoppingBag size={20} />
            </div>

            <div className="management-list">
              {visibleItems.map(item => (
                <div className="management-item" key={item.id}>
                  <div className="management-item-main">
                    <strong>{item.name}</strong>
                    <small>
                      {categories.find(c => c.id === item.category_id)?.name ?? 'Uncategorised'}
                      {' · '}
                      {item.is_available ? 'Available' : 'Unavailable'}
                      {' · '}
                      {item.is_active ? 'Active' : 'Inactive'}
                    </small>
                    <b>{formatCurrency(item.base_price)}</b>
                    {item.variants.map(variant => (
                      <div className="variant-row" key={variant.id}>
                        <span>
                          {variant.variant_name} — {formatCurrency(variant.price)}
                        </span>
                        <div className="row-actions">
                          {variant.is_active && (
                            <button
                              className="small-icon-btn"
                              title="Edit variant"
                              onClick={() => {
                                setVariantItemId(item.id)
                                setVariantName(variant.variant_name)
                                setVariantPrice(String(variant.price))
                                setEditingVariant(variant.id)
                              }}
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                          {variant.is_active && canDeactivate && (
                            <button
                              className="small-icon-btn danger-icon"
                              title="Deactivate variant"
                              onClick={() => deactivateVariant(variant)}
                            >
                              <Power size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="row-actions">
                    {item.is_active && (
                      <button
                        className="secondary-btn compact-btn"
                        onClick={() => startEditItem(item)}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                    )}
                    {item.is_active && canDeactivate && (
                      <button
                        className="secondary-btn compact-btn danger-btn"
                        onClick={() => deactivateItem(item)}
                      >
                        <Power size={14} /> Deactivate
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {visibleItems.length === 0 && (
                <p className="management-empty">
                  No menu items found. Add your first item using the form above.
                </p>
              )}
            </div>
          </section>

          <section className="panel management-panel management-wide">
            <div className="management-panel-heading">
              <div>
                <h2>{editingVariant ? 'Edit variant' : 'Add item variant'}</h2>
                <p className="muted">
                  Use variants for different sizes or portions.
                </p>
              </div>
              <Plus size={20} />
            </div>

            <form className="management-form variant-form" onSubmit={saveVariant}>
              <label>
                Menu item *
                <select
                  value={variantItemId}
                  onChange={e => setVariantItemId(e.target.value)}
                  required
                  disabled={!canManage}
                >
                  <option value="">Select menu item</option>
                  {items.filter(item => item.is_active).map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Variant name *
                <input
                  value={variantName}
                  onChange={e => setVariantName(e.target.value)}
                  required
                  disabled={!canManage}
                  placeholder="e.g. Full / Half"
                />
              </label>
              <label>
                Variant price (₹) *
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={variantPrice}
                  onChange={e => setVariantPrice(e.target.value)}
                  required
                  disabled={!canManage}
                  placeholder="0.00"
                />
              </label>
              <div className="form-actions">
                <button className="primary-btn" disabled={!canManage || busy}>
                  {editingVariant ? 'Update variant' : 'Add variant'}
                </button>
                {editingVariant && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setEditingVariant(null)
                      setVariantItemId('')
                      setVariantName('')
                      setVariantPrice('')
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>
        </>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* TABLE MANAGEMENT                                                           */
/* -------------------------------------------------------------------------- */

function TableManagement({
  profile,
}: {
  profile: Profile
}) {
  const canManage = hasPermission(profile, 'tables.manage')

  const [tables, setTables] = useState<DiningTable[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [showInactive, setShowInactive] = useState(false)

  const [tableNumber, setTableNumber] = useState('')
  const [capacity, setCapacity] = useState('4')
  const [sectionName, setSectionName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  async function loadTables() {
    if (!supabase) return

    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('dining_tables')
      .select('*')
      .eq('restaurant_id', profile.restaurant_id)
      .order('table_number')

    if (error) setError(error.message)
    else setTables(data ?? [])

    setLoading(false)
  }

  useEffect(() => {
    loadTables()
  }, [profile.restaurant_id])

  function resetForm() {
    setTableNumber('')
    setCapacity('4')
    setSectionName('')
    setEditingId(null)
  }

  async function saveTable(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    const seats = Number(capacity)

    if (!Number.isFinite(seats) || seats < 1) {
      setError('Table capacity must be at least 1.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        restaurant_id: profile.restaurant_id,
        table_number: tableNumber.trim(),
        capacity: seats,
        section_name: sectionName.trim() || null,
      }

      const result = editingId
        ? await supabase
            .from('dining_tables')
            .update(payload)
            .eq('id', editingId)
            .eq('restaurant_id', profile.restaurant_id)
        : await supabase
            .from('dining_tables')
            .insert(payload)

      if (result.error) throw result.error

      setMessage(editingId ? 'Table updated.' : 'Table added.')
      resetForm()
      await loadTables()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save table.')
    } finally {
      setBusy(false)
    }
  }

  async function deactivateTable(table: DiningTable) {
    if (!supabase || !canManage) return
    if (!window.confirm(`Deactivate Table ${table.table_number}?`)) return

    const { error } = await supabase
      .from('dining_tables')
      .update({ is_active: false })
      .eq('id', table.id)
      .eq('restaurant_id', profile.restaurant_id)

    if (error) {
      setError(error.message)
      return
    }

    setMessage(`Table ${table.table_number} deactivated.`)
    await loadTables()
  }

  const visibleTables = tables.filter(
    table => showInactive || table.is_active
  )

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">RESTAURANT SETUP</span>
          <h1>Table Management</h1>
          <p className="muted">Configure your restaurant's dining tables.</p>
        </div>
        <button className="secondary-btn" onClick={loadTables}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      {!canManage && (
        <div className="notice error-notice">
          Your account does not have permission to manage dining tables.
          Please contact an administrator if you need access.
        </div>
      )}

      {canManage && (
        <section className="panel management-panel table-form-panel">
          <div className="management-panel-heading">
            <div>
              <h2>{editingId ? 'Edit dining table' : 'Add dining table'}</h2>
              <p className="muted">Enter the table number and seating capacity.</p>
            </div>
            <ChefHat size={20} />
          </div>

          <form className="management-form table-form" onSubmit={saveTable}>
            <label>
              Table number *
              <input
                value={tableNumber}
                onChange={e => setTableNumber(e.target.value)}
                required
                placeholder="e.g. 1 or A1"
              />
            </label>
            <label>
              Seating capacity *
              <input
                type="number"
                min="1"
                value={capacity}
                onChange={e => setCapacity(e.target.value)}
                required
              />
            </label>
            <label>
              Section
              <input
                value={sectionName}
                onChange={e => setSectionName(e.target.value)}
                placeholder="e.g. Indoor / Outdoor"
              />
            </label>
            <div className="form-actions">
              <button className="primary-btn" disabled={busy}>
                {editingId ? 'Update table' : 'Add table'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="panel management-panel management-wide">
        <div className="management-panel-heading">
          <div>
            <h2>Dining tables</h2>
            <p className="muted">{visibleTables.length} table records</p>
          </div>
          <label className="inline-checkbox">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={e => setShowInactive(e.target.checked)}
            />
            Show inactive
          </label>
        </div>

        {loading ? (
          <div className="management-empty">Loading tables…</div>
        ) : visibleTables.length === 0 ? (
          <div className="management-empty">
            No tables found. Add your first dining table above.
          </div>
        ) : (
          <div className="table-card-grid">
            {visibleTables.map(table => (
              <article className="dining-table-card" key={table.id}>
                <div className="table-card-icon"><ChefHat size={22} /></div>
                <strong>Table {table.table_number}</strong>
                <span>{table.capacity ?? 0} seats</span>
                <small>{table.section_name || 'No section assigned'}</small>
                <span className={table.is_active ? 'table-active' : 'table-inactive'}>
                  {table.is_active ? 'Active' : 'Inactive'}
                </span>
                {canManage && table.is_active && (
                  <div className="row-actions">
                    <button
                      className="small-icon-btn"
                      title="Edit table"
                      onClick={() => {
                        setEditingId(table.id)
                        setTableNumber(table.table_number)
                        setCapacity(String(table.capacity ?? 4))
                        setSectionName(table.section_name ?? '')
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="small-icon-btn danger-icon"
                      title="Deactivate table"
                      onClick={() => deactivateTable(table)}
                    >
                      <Power size={15} />
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* POS AND BILLING                                                            */
/* -------------------------------------------------------------------------- */


/* -------------------------------------------------------------------------- */
/* POS AND BILLING                                                            */
/* -------------------------------------------------------------------------- */

function PosScreen({
  profile,
  onBack,
}: {
  profile: Profile
  onBack: () => void
}) {
  const [categories, setCategories] = useState<Category[]>([])
  const [items, setItems] = useState<MenuItem[]>([])
  const [tables, setTables] = useState<DiningTable[]>([])
  const [qrAccounts, setQrAccounts] = useState<QrAccount[]>([])
  const [cart, setCart] = useState<CartItem[]>([])

  const [categoryId, setCategoryId] = useState('all')
  const [search, setSearch] = useState('')
  const [orderType, setOrderType] = useState<OrderType>('takeaway')
  const [tableId, setTableId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [discount, setDiscount] = useState('0')

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [qrAccountId, setQrAccountId] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentReference, setPaymentReference] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadPosData() {
    if (!supabase) return

    setLoading(true)
    setError('')

    try {
      const [categoryResult, itemResult, variantResult, tableResult, qrResult] =
        await Promise.all([
          supabase.from('menu_categories')
            .select('id, name')
            .eq('restaurant_id', profile.restaurant_id)
            .eq('is_active', true)
            .order('sort_order'),

          supabase.from('menu_items')
            .select('id, category_id, name, base_price, is_available')
            .eq('restaurant_id', profile.restaurant_id)
            .eq('is_active', true)
            .eq('is_available', true)
            .order('name'),

          supabase.from('item_variants')
            .select('id, menu_item_id, variant_name, price')
            .eq('restaurant_id', profile.restaurant_id)
            .eq('is_active', true),

          supabase.from('dining_tables')
            .select('id, table_number, capacity, section_name')
            .eq('restaurant_id', profile.restaurant_id)
            .eq('is_active', true)
            .order('table_number'),

          supabase.from('payment_qr_accounts')
            .select('id, display_name')
            .eq('restaurant_id', profile.restaurant_id)
            .eq('is_active', true)
            .order('display_name'),
        ])

      if (categoryResult.error) throw categoryResult.error
      if (itemResult.error) throw itemResult.error
      if (variantResult.error) throw variantResult.error
      if (tableResult.error) throw tableResult.error
      if (qrResult.error) throw qrResult.error

      const variants = variantResult.data ?? []

      setCategories(categoryResult.data ?? [])

      setItems((itemResult.data ?? []).map(item => ({
        ...item,
        base_price: Number(item.base_price),
        variants: variants
          .filter(v => v.menu_item_id === item.id)
          .map(v => ({
            id: v.id,
            variant_name: v.variant_name,
            price: Number(v.price),
          })),
      })))

      setTables((tableResult.data ?? []).map(table => ({
        ...table,
        capacity: table.capacity ?? 0,
        is_active: true,
      })))

      setQrAccounts(qrResult.data ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load POS data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPosData()
  }, [profile.restaurant_id])

  const filteredItems = useMemo(() => items.filter(item => {
    const categoryMatches =
      categoryId === 'all' || item.category_id === categoryId

    const searchMatches =
      item.name.toLowerCase().includes(search.trim().toLowerCase())

    return categoryMatches && searchMatches
  }), [items, categoryId, search])

  const subtotal = cart.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  )

  const discountAmount = Math.min(
    subtotal,
    Math.max(0, Number(discount) || 0)
  )

  const taxAmount = 0
  const grandTotal = Math.max(0, subtotal - discountAmount + taxAmount)

  const totalQuantity = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  )

  const selectedTable = tables.find(table => table.id === tableId)

  function addToCart(item: MenuItem, variant?: Variant) {
    const variantId = variant?.id ?? null

    setCart(current => {
      const existing = current.findIndex(
        line => line.menuItemId === item.id && line.variantId === variantId
      )

      if (existing >= 0) {
        return current.map((line, index) =>
          index === existing
            ? { ...line, quantity: line.quantity + 1 }
            : line
        )
      }

      return [...current, {
        menuItemId: item.id,
        name: item.name,
        quantity: 1,
        unitPrice: variant ? variant.price : item.base_price,
        variantName: variant?.variant_name ?? null,
        variantId,
      }]
    })
  }

  function updateQuantity(index: number, quantity: number) {
    setCart(current =>
      current.map((item, i) =>
        i === index ? { ...item, quantity } : item
      ).filter(item => item.quantity > 0)
    )
  }

  async function saveOrder() {
    if (!supabase) return

    setError('')
    setMessage('')

    if (cart.length === 0) return setError('Add at least one item.')
    if (grandTotal <= 0) return setError('Bill total must be greater than zero.')

    if (orderType === 'dine_in' && !tableId) {
      return setError('Select a dining table.')
    }

    if (orderType === 'dine_in' && !selectedTable) {
      return setError('Selected dining table is no longer available. Please refresh.')
    }

    if (paymentMethod === 'upi' && !qrAccountId) {
      return setError('Select the QR account used for payment.')
    }

    const amountReceived = Number(paymentAmount || grandTotal)

    if (
      !Number.isFinite(amountReceived) ||
      amountReceived <= 0 ||
      amountReceived > grandTotal
    ) {
      return setError('Enter a valid payment amount.')
    }

    setSaving(true)

    try {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser()

      if (userError) throw userError
      if (!user) throw new Error('Please sign in again.')

      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          restaurant_id: profile.restaurant_id,
          order_type: orderType,
          status: 'confirmed',
          dining_table_id: orderType === 'dine_in' ? tableId : null,
          customer_name: customerName.trim() || null,
          customer_phone: customerPhone.trim() || null,
          created_by: user.id,
        })
        .select('id, order_number')
        .single()

      if (orderError) throw orderError

      const orderLines = cart.map(item => ({
        restaurant_id: profile.restaurant_id,
        order_id: order.id,
        menu_item_id: item.menuItemId,
        item_name_snapshot: item.name,
        variant_name_snapshot: item.variantName,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        discount_amount: 0,
        tax_rate: 0,
        tax_amount: 0,
        line_total: item.unitPrice * item.quantity,
      }))

      const { error: linesError } = await supabase
        .from('order_items')
        .insert(orderLines)

      if (linesError) throw linesError

      const { data: bill, error: billError } = await supabase
        .from('bills')
        .insert({
          restaurant_id: profile.restaurant_id,
          order_id: order.id,
          bill_number: `CS-${Date.now()}`,
          subtotal,
          discount_amount: discountAmount,
          tax_amount: taxAmount,
          grand_total: grandTotal,
          status: 'issued',
          created_by: user.id,
        })
        .select('id')
        .single()

      if (billError) throw billError

      const selectedAccount = qrAccounts.find(
        account => account.id === qrAccountId
      )

      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          restaurant_id: profile.restaurant_id,
          bill_id: bill.id,
          method: paymentMethod,
          amount: amountReceived,
          status: 'paid',
          reference_number: paymentReference.trim() || null,
          received_by: user.id,
          payment_qr_account_id:
            paymentMethod === 'upi' ? qrAccountId : null,
          payment_receiver_snapshot:
            paymentMethod === 'upi'
              ? selectedAccount?.display_name ?? null
              : null,
        })

      if (paymentError) throw paymentError

      const remaining = grandTotal - amountReceived

      setMessage(
        `Order #${order.order_number} saved. ` +
        (remaining > 0
          ? `Remaining balance: ${formatCurrency(remaining)}`
          : 'Payment recorded successfully.')
      )

      setCart([])
      setDiscount('0')
      setPaymentAmount('')
      setPaymentReference('')
      setCustomerName('')
      setCustomerPhone('')
      setTableId('')
      setQrAccountId('')
      setOrderType('takeaway')
      setPaymentMethod('cash')
    } catch (err) {
      console.error('POS save error:', err)
      setError(err instanceof Error ? err.message : 'Unable to save order.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pos-screen">
      <div className="pos-page-heading">
        <div>
          <span className="eyebrow">POINT OF SALE</span>
          <h1>New order</h1>
          <p className="muted">
            Select items, add them to the order and collect payment.
          </p>
        </div>

        <div className="pos-heading-actions">
          <button className="secondary-btn" onClick={onBack}>
            Back to overview
          </button>
          <button
            className="secondary-btn"
            onClick={loadPosData}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      {loading ? (
        <div className="pos-loading panel">
          <div className="loading-spinner" />
          <strong>Loading your cafe menu…</strong>
        </div>
      ) : (
        <div className="pos-layout">
          <section className="panel pos-menu-panel">
            <div className="pos-section-heading">
              <div>
                <span className="eyebrow">ORDER ITEMS</span>
                <h2>Choose from menu</h2>
                <p className="muted">{items.length} available menu items</p>
              </div>
              <div className="menu-count">
                <ShoppingBag size={17} /> {items.length}
              </div>
            </div>

            <div className="search-box pos-search">
              <Search size={17} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search food, drinks, desserts…"
              />
              {search && (
                <button
                  className="clear-search"
                  onClick={() => setSearch('')}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="pos-categories">
              <button
                className={categoryId === 'all' ? 'selected' : ''}
                onClick={() => setCategoryId('all')}
              >
                All items
              </button>

              {categories.map(category => (
                <button
                  key={category.id}
                  className={categoryId === category.id ? 'selected' : ''}
                  onClick={() => setCategoryId(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <div className="pos-empty">
                <ShoppingBag size={30} />
                <h3>No menu items available</h3>
                <p>Add active and available items in Menu Management.</p>
              </div>
            ) : (
              <div className="pos-item-grid">
                {filteredItems.map(item => (
                  <article className="pos-item-card" key={item.id}>
                    <div className="pos-item-card-top">
                      <div className="menu-item-icon">
                        <ChefHat size={19} />
                      </div>
                      <span className="available-tag">Available</span>
                    </div>

                    <h3>{item.name}</h3>

                    {item.variants.length > 0 ? (
                      <div className="pos-variants">
                        {item.variants.map(variant => (
                          <button
                            key={variant.id}
                            onClick={() => addToCart(item, variant)}
                          >
                            <span>
                              <b>{variant.variant_name}</b>
                              <small>{formatCurrency(variant.price)}</small>
                            </span>
                            <span className="variant-add">
                              <Plus size={16} />
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="pos-item-footer">
                        <strong>{formatCurrency(item.base_price)}</strong>
                        <button
                          className="add-item-btn"
                          onClick={() => addToCart(item)}
                        >
                          <Plus size={18} /> Add
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside className="panel pos-cart-panel">
            <div className="pos-cart-heading">
              <div>
                <span className="eyebrow">BILLING</span>
                <h2>Current order</h2>
                <p className="muted">
                  {totalQuantity} items · {cart.length} item types
                </p>
              </div>

              <div className="cart-icon">
                <ShoppingCart size={20} />
                <span>{totalQuantity}</span>
              </div>
            </div>

            <div className="pos-order-type">
              <label>Order type</label>

              <div className="order-type-options">
                <button
                  className={orderType === 'dine_in' ? 'selected' : ''}
                  onClick={() => {
                    setOrderType('dine_in')
                    setTableId('')
                  }}
                >
                  <ChefHat size={16} /> Dine-in
                </button>

                <button
                  className={orderType === 'takeaway' ? 'selected' : ''}
                  onClick={() => {
                    setOrderType('takeaway')
                    setTableId('')
                  }}
                >
                  <ShoppingBag size={16} /> Takeaway
                </button>

                <button
                  className={orderType === 'delivery' ? 'selected' : ''}
                  onClick={() => {
                    setOrderType('delivery')
                    setTableId('')
                  }}
                >
                  <Activity size={16} /> Delivery
                </button>
              </div>
            </div>

            {/* VISUAL DINING TABLE SELECTION */}
            {orderType === 'dine_in' && (
              <div className="table-select-area">
                <div className="table-selection-heading">
                  <label>Select dining table *</label>
                  <span className="muted">
                    {tables.length} tables available
                  </span>
                </div>

                {tables.length === 0 ? (
                  <div className="inline-warning">
                    No active tables found. Please check Table Management.
                  </div>
                ) : (
                  <div
                    className="pos-table-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '12px',
                      marginTop: '12px',
                    }}
                  >
                    {tables.map(table => {
                      const isSelected = tableId === table.id

                      return (
                        <button
                          key={table.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setTableId(table.id)}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '12px 8px',
                            borderRadius: '12px',
                            border: isSelected
                              ? '2px solid var(--accent, #16a34a)'
                              : '1px solid var(--border, #dedede)',
                            background: isSelected
                              ? 'var(--surface-selected, rgba(22, 163, 74, 0.09))'
                              : 'var(--surface, transparent)',
                            color: 'inherit',
                            cursor: 'pointer',
                            width: '100%',
                            transition: 'border-color 0.15s ease',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'center',
                              gap: '22px',
                            }}
                          >
                            <Armchair size={19} />
                            <Armchair size={19} />
                          </div>

                          <div
                            style={{
                              width: '100%',
                              minHeight: '62px',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              borderRadius: '8px',
                              background: isSelected
                                ? 'rgba(22, 163, 74, 0.12)'
                                : 'var(--panel-muted, rgba(128,128,128,0.10))',
                            }}
                          >
                            <ChefHat size={20} />
                            <strong>{table.table_number}</strong>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'center',
                              gap: '22px',
                            }}
                          >
                            <Armchair size={19} />
                            <Armchair size={19} />
                          </div>

                          <span style={{ fontSize: '12px' }}>
                            {table.capacity ?? 0} seats
                          </span>

                          <span
                            style={{
                              fontSize: '12px',
                              fontWeight: 600,
                              color: isSelected
                                ? 'var(--accent, #16a34a)'
                                : 'var(--muted, #777)',
                            }}
                          >
                            {isSelected ? '✓ Selected' : 'Available'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}

                {selectedTable && (
                  <div
                    className="notice success-notice"
                    style={{ marginTop: '12px' }}
                  >
                    Selected: <strong>{selectedTable.table_number}</strong>
                    {' · '}
                    {selectedTable.capacity ?? 0} seats
                  </div>
                )}
              </div>
            )}

            {orderType === 'delivery' && (
              <div className="customer-fields">
                <label>
                  Customer name
                  <input
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                  />
                </label>

                <label>
                  Customer phone
                  <input
                    value={customerPhone}
                    onChange={e => setCustomerPhone(e.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="cart-items-heading">
              <strong>Order items</strong>
              <button
                className="text-btn danger-text"
                onClick={() => setCart([])}
              >
                <Trash2 size={13} /> Clear
              </button>
            </div>

            <div className="pos-cart-lines">
              {cart.map((item, index) => (
                <div
                  className="pos-cart-line"
                  key={`${item.menuItemId}-${item.variantId}`}
                >
                  <div className="cart-line-info">
                    <strong>{item.name}</strong>
                    {item.variantName && <small>{item.variantName}</small>}
                    <small>{formatCurrency(item.unitPrice)} each</small>
                  </div>

                  <div className="pos-quantity">
                    <button
                      onClick={() => updateQuantity(index, item.quantity - 1)}
                    >
                      <Minus size={13} />
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(index, item.quantity + 1)}
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <strong className="cart-line-total">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </strong>
                </div>
              ))}

              {cart.length === 0 && (
                <div className="empty-cart">
                  <ShoppingCart size={27} />
                  <strong>Your order is empty</strong>
                  <span>Select menu items to start billing.</span>
                </div>
              )}
            </div>

            <div className="pos-discount">
              <label htmlFor="discount">Discount amount (₹)</label>
              <input
                id="discount"
                type="number"
                min="0"
                max={subtotal}
                value={discount}
                onChange={e => setDiscount(e.target.value)}
              />
            </div>

            <div className="pos-totals">
              <div>
                <span>Subtotal</span>
                <strong>{formatCurrency(subtotal)}</strong>
              </div>
              <div>
                <span>Discount</span>
                <strong>− {formatCurrency(discountAmount)}</strong>
              </div>
              <div>
                <span>Tax</span>
                <strong>{formatCurrency(taxAmount)}</strong>
              </div>
              <div className="pos-grand-total">
                <span>Grand total</span>
                <strong>{formatCurrency(grandTotal)}</strong>
              </div>
            </div>

            <div className="pos-payment">
              <div className="payment-heading">
                <div>
                  <span className="eyebrow">COLLECT PAYMENT</span>
                  <h3>Payment method</h3>
                </div>
                <CreditCard size={20} />
              </div>

              <div className="pos-payment-methods">
                <button
                  className={paymentMethod === 'cash' ? 'selected' : ''}
                  onClick={() => {
                    setPaymentMethod('cash')
                    setQrAccountId('')
                  }}
                >
                  <CircleDollarSign size={17} /> Cash
                </button>

                <button
                  className={paymentMethod === 'upi' ? 'selected' : ''}
                  onClick={() => setPaymentMethod('upi')}
                >
                  <CreditCard size={17} /> UPI
                </button>
              </div>

              {paymentMethod === 'upi' && (
                <div className="upi-fields">
                  <label>Which QR code was used? *</label>

                  <div className="qr-account-options">
                    {qrAccounts.map(account => (
                      <button
                        key={account.id}
                        className={
                          qrAccountId === account.id ? 'selected' : ''
                        }
                        onClick={() => setQrAccountId(account.id)}
                      >
                        {account.display_name}
                        {qrAccountId === account.id && <span>✓</span>}
                      </button>
                    ))}
                  </div>

                  <label>
                    UPI reference number (optional)
                    <input
                      value={paymentReference}
                      onChange={e => setPaymentReference(e.target.value)}
                      placeholder="Transaction reference"
                    />
                  </label>
                </div>
              )}

              <label className="amount-label">
                Amount received (₹)
                <input
                  type="number"
                  min="0.01"
                  max={grandTotal}
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  placeholder={grandTotal.toFixed(2)}
                />
              </label>

              <p className="payment-hint">
                Leave blank to record the full bill amount. For partial
                payment, enter the amount received.
              </p>
            </div>

            <button
              className="primary-btn full save-order-btn"
              disabled={
                saving ||
                cart.length === 0 ||
                (orderType === 'dine_in' && !tableId) ||
                (paymentMethod === 'upi' && !qrAccountId)
              }
              onClick={saveOrder}
            >
              {saving
                ? 'Saving order…'
                : <><CreditCard size={17} /> Save order & record payment</>}
            </button>

            <p className="secure-note">
              <span /> Payment is recorded after cashier confirmation.
            </p>
          </aside>
        </div>
      )}
    </div>
  )
}


/* -------------------------------------------------------------------------- */
/* ORDERS MANAGEMENT                                                          */
/* -------------------------------------------------------------------------- */

type OrderRecord = {
  id: string
  order_number: number
  order_type: OrderType
  status: string
  dining_table_id: string | null
  customer_name: string | null
  customer_phone: string | null
  notes: string | null
  created_at: string
  completed_at: string | null
  cancellation_reason: string | null
}

type OrderStatusHistoryRecord = {
  id: string
  order_id: string
  old_status: string | null
  new_status: string
  changed_by: string | null
  reason: string | null
  created_at: string
}

type OrderLineRecord = {
  id: string
  order_id: string
  item_name_snapshot: string
  variant_name_snapshot: string | null
  quantity: number
  unit_price: number
  line_total: number
}

type OrderBillRecord = {
  id: string
  order_id: string
  bill_number: string
  subtotal: number
  discount_amount: number
  tax_amount: number
  grand_total: number
  status: string
  issued_at: string
}

type OrderPaymentRecord = {
  id: string
  bill_id: string
  method: string
  amount: number
  status: string
  reference_number: string | null
  paid_at: string
}

function OrdersManagement({ profile }: { profile: Profile }) {
  const [statusHistory, setStatusHistory] = useState<OrderStatusHistoryRecord[]>([])
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [orderItems, setOrderItems] = useState<OrderLineRecord[]>([])
  const [bills, setBills] = useState<OrderBillRecord[]>([])
  const [payments, setPayments] = useState<OrderPaymentRecord[]>([])
  const [tables, setTables] = useState<DiningTable[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)

  
async function loadOrders() {
  if (!supabase) return

  setLoading(true)
  setError('')

  try {
    const { data: orderData, error: orderError } = await supabase
      .from('orders')
      .select(`
        id,
        order_number,
        order_type,
        status,
        dining_table_id,
        customer_name,
        customer_phone,
        notes,
        created_at,
        completed_at,
        cancellation_reason
      `)
      .eq('restaurant_id', profile.restaurant_id)
      .order('created_at', { ascending: false })

    if (orderError) throw orderError

    const orderRows = (orderData ?? []) as OrderRecord[]
    setOrders(orderRows)

    if (orderRows.length === 0) {
      setOrderItems([])
      setBills([])
      setPayments([])
      setTables([])
      setStatusHistory([])
      return
    }

    const orderIds = orderRows.map(order => order.id)

    const tableIds = [
      ...new Set(
        orderRows
          .map(order => order.dining_table_id)
          .filter((id): id is string => Boolean(id))
      ),
    ]

    const [
      itemResult,
      billResult,
      tableResult,
      historyResult,
    ] = await Promise.all([
      supabase
        .from('order_items')
        .select(`
          id,
          order_id,
          item_name_snapshot,
          variant_name_snapshot,
          quantity,
          unit_price,
          line_total
        `)
        .eq('restaurant_id', profile.restaurant_id)
        .in('order_id', orderIds),

      supabase
        .from('bills')
        .select(`
          id,
          order_id,
          bill_number,
          subtotal,
          discount_amount,
          tax_amount,
          grand_total,
          status,
          issued_at
        `)
        .eq('restaurant_id', profile.restaurant_id)
        .in('order_id', orderIds),

      tableIds.length > 0
        ? supabase
            .from('dining_tables')
            .select('id, table_number, capacity, section_name')
            .eq('restaurant_id', profile.restaurant_id)
            .in('id', tableIds)
        : Promise.resolve({ data: [], error: null }),

      supabase
        .from('order_status_history')
        .select(`
          id,
          order_id,
          old_status,
          new_status,
          changed_by,
          reason,
          created_at
        `)
        .eq('restaurant_id', profile.restaurant_id)
        .in('order_id', orderIds)
        .order('created_at', { ascending: false }),
    ])

    if (itemResult.error) throw itemResult.error
    if (billResult.error) throw billResult.error
    if (tableResult.error) throw tableResult.error
    if (historyResult.error) throw historyResult.error

    const itemRows = (itemResult.data ?? []) as OrderLineRecord[]
    const billRows = (billResult.data ?? []) as OrderBillRecord[]
    const tableRows = (tableResult.data ?? []) as DiningTable[]
    const historyRows = (historyResult.data ?? []) as OrderStatusHistoryRecord[]

    setOrderItems(itemRows)
    setBills(billRows)
    setTables(tableRows)
    setStatusHistory(historyRows)

    const billIds = billRows.map(bill => bill.id)

    if (billIds.length > 0) {
      const { data: paymentData, error: paymentError } = await supabase
        .from('payments')
        .select(`
          id,
          bill_id,
          method,
          amount,
          status,
          reference_number,
          paid_at
        `)
        .eq('restaurant_id', profile.restaurant_id)
        .in('bill_id', billIds)

      if (paymentError) throw paymentError

      setPayments((paymentData ?? []) as OrderPaymentRecord[])
    } else {
      setPayments([])
    }
  } catch (err) {
    console.error('Orders loading error:', err)
    setError(
      err instanceof Error ? err.message : 'Unable to load orders.'
    )
  } finally {
    setLoading(false)
  }
}

  
  async function updateOrderStatus(
    orderId: string,
    newStatus: 'confirmed' | 'completed' | 'cancelled',
    reason: string | null = null
  ) {
    if (!supabase || updatingOrderId !== null) return

    setUpdatingOrderId(orderId)
    setError('')
    setMessage('')

    try {
      const { data: updateResult, error: updateError } = await supabase.rpc(
        'update_order_status',
        {
          p_order_id: orderId,
          p_new_status: newStatus,
          p_cancellation_reason: reason,
        }
      )

      if (updateError) {
        throw updateError
      }

      const result = updateResult as {
        status?: string
        completed?: boolean
        warnings?: string[]
      } | null

      if (newStatus === 'completed') {
        const missingRecipes = Array.isArray(result?.warnings)
          ? result.warnings.filter(Boolean)
          : []

        setMessage(
          missingRecipes.length > 0
            ? `Order completed. Stock was not deducted for items without recipes: ${missingRecipes.join(', ')}.`
            : 'Order completed and recipe-based stock deducted successfully.'
        )
      } else if (newStatus === 'confirmed') {
        setMessage('Order confirmed successfully.')
      } else {
        setMessage('Order cancelled successfully.')
      }

      setCancellingOrderId(null)
      setCancellationReason('')

      await loadOrders()
    } catch (err) {
      console.error('Error updating order status:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update order status.'
      )
    } finally {
      setUpdatingOrderId(null)
    }
  }


  
  async function submitCancellation() {
    if (!cancellingOrderId) return

    const reason = cancellationReason.trim()

    if (!reason) {
      setError('Please enter a cancellation reason.')
      return
    }

    await updateOrderStatus(
      cancellingOrderId,
      'cancelled',
      reason
    )
  }



  useEffect(() => {
    loadOrders()
  }, [profile.restaurant_id])

  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const matchesSearch =
        String(order.order_number).includes(search.trim()) ||
        (order.customer_name ?? '')
          .toLowerCase()
          .includes(search.trim().toLowerCase()) ||
        (order.customer_phone ?? '').includes(search.trim())

      const matchesStatus =
        statusFilter === 'all' || order.status === statusFilter

      const matchesType =
        typeFilter === 'all' || order.order_type === typeFilter

      return matchesSearch && matchesStatus && matchesType
    })
  }, [orders, search, statusFilter, typeFilter])

  function getTable(tableId: string | null) {
    return tables.find(table => table.id === tableId)
  }

  function getBill(orderId: string) {
    return bills.find(bill => bill.order_id === orderId)
  }

  function getOrderPayments(orderId: string) {
    const bill = getBill(orderId)
    if (!bill) return []
    return payments.filter(payment => payment.bill_id === bill.id)
  }

  function getPaymentStatus(orderId: string) {
    const orderPayments = getOrderPayments(orderId)

    if (orderPayments.length === 0) return 'Unpaid'

    if (orderPayments.some(payment => payment.status === 'refunded')) {
      return 'Refunded'
    }

    const paidAmount = orderPayments
      .filter(payment => payment.status === 'paid')
      .reduce((sum, payment) => sum + Number(payment.amount), 0)

    const bill = getBill(orderId)

    if (!bill) return 'Payment recorded'

    if (paidAmount >= Number(bill.grand_total)) return 'Paid'
    if (paidAmount > 0) return 'Partially paid'

    return 'Pending'
  }

  const counts = {
    all: orders.length,
    open: orders.filter(order => order.status === 'open').length,
    confirmed: orders.filter(order => order.status === 'confirmed').length,
    completed: orders.filter(order => order.status === 'completed').length,
    cancelled: orders.filter(order => order.status === 'cancelled').length,
  }

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">ORDER MANAGEMENT</span>
          <h1>Orders</h1>
          <p className="muted">
            View orders, ordered items, bills and payment information.
          </p>
        </div>

        <button
          className="secondary-btn"
          onClick={loadOrders}
          disabled={loading}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      <div className="stat-grid">
        {[
          { label: 'All orders', value: counts.all },
          { label: 'Open', value: counts.open },
          { label: 'Confirmed', value: counts.confirmed },
          { label: 'Completed', value: counts.completed },
        ].map(stat => (
          <article className="stat-card" key={stat.label}>
            <div className="stat-top">
              <span>{stat.label}</span>
              <ClipboardList size={19} />
            </div>
            <div className="stat-value">{stat.value}</div>
          </article>
        ))}
      </div>

      <section className="panel management-panel management-wide">
        <div className="management-panel-heading">
          <div>
            <h2>Order list</h2>
            <p className="muted">
              Showing {filteredOrders.length} of {orders.length} orders
            </p>
          </div>
          <ShoppingBag size={20} />
        </div>

        <div className="management-form">
          <label>
            Search orders
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Order number, customer name or phone"
            />
          </label>

          <label>
            Order status
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>

          <label>
            Order type
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
            >
              <option value="all">All types</option>
              <option value="dine_in">Dine-in</option>
              <option value="takeaway">Takeaway</option>
              <option value="delivery">Delivery</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="management-empty">Loading orders…</div>
        ) : filteredOrders.length === 0 ? (
          <div className="management-empty">
            No orders found for the selected filters.
          </div>
        ) : (
          <div className="management-list">
            {filteredOrders.map(order => {
              const table = getTable(order.dining_table_id)
              const bill = getBill(order.id)
              const items = orderItems.filter(
                item => item.order_id === order.id
              )
              const orderPayments = getOrderPayments(order.id)
              const isExpanded = expandedOrder === order.id

              return (
                <article className="management-item order-management-item" key={order.id}>
                  <div className="management-item-main">
                    <div className="management-panel-heading">
                      <div>
                        <strong>Order #{order.order_number}</strong>
                        <small>
                          {new Date(order.created_at).toLocaleString('en-IN')}
                        </small>
                      </div>

                      <span className={`status-badge status-${order.status}`}>
                        {order.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="access-summary">
                      <p>
                        <strong>Type:</strong>{' '}
                        {order.order_type.replace('_', ' ')}
                      </p>

                      {order.order_type === 'dine_in' && (
                        <p>
                          <strong>Table:</strong>{' '}
                          {table?.table_number ?? 'Table unavailable'}
                        </p>
                      )}

                      {order.customer_name && (
                        <p><strong>Customer:</strong> {order.customer_name}</p>
                      )}

                      {order.customer_phone && (
                        <p><strong>Phone:</strong> {order.customer_phone}</p>
                      )}

                      <p>
                        <strong>Items:</strong> {items.length} line items
                      </p>

                      <p>
                        <strong>Bill total:</strong>{' '}
                        {bill
                          ? formatCurrency(Number(bill.grand_total))
                          : 'Bill not found'}
                      </p>

                      <p>
                        <strong>Payment:</strong> {getPaymentStatus(order.id)}
                      </p>
                    </div>
                  </div>

                  
                  
                  <div className="row-actions">
                    {order.status === 'open' && (
                      <button
                        type="button"
                        className="primary-btn compact-btn"
                        disabled={updatingOrderId !== null}
                        onClick={() =>
                          updateOrderStatus(order.id, 'confirmed')
                        }
                      >
                        {updatingOrderId === order.id
                          ? 'Updating...'
                          : 'Confirm order'}
                      </button>
                    )}

                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        className="primary-btn compact-btn"
                        disabled={updatingOrderId !== null}
                        onClick={() =>
                          updateOrderStatus(order.id, 'completed')
                        }
                      >
                        {updatingOrderId === order.id
                          ? 'Updating...'
                          : 'Complete order'}
                      </button>
                    )}

                    {(order.status === 'open' ||
                      order.status === 'confirmed') && (
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        disabled={updatingOrderId !== null}
                        onClick={() => {
                          setCancellingOrderId(order.id)
                          setCancellationReason('')
                          setError('')
                        }}
                      >
                        Cancel order
                      </button>
                    )}

                    <button
                      type="button"
                      className="secondary-btn compact-btn"
                      onClick={() =>
                        setExpandedOrder(isExpanded ? null : order.id)
                      }
                    >
                      {isExpanded ? 'Hide details' : 'View details'}
                    </button>
                  </div>

                  {cancellingOrderId === order.id && (
                    <div className="management-wide order-detail-panel">
                      <h3>Cancel order #{order.order_number}</h3>

                      <form
                        className="management-form"
                        onSubmit={e => {
                          e.preventDefault()
                          submitCancellation()
                        }}
                      >
                        <label>
                          Cancellation reason *
                          <textarea
                            rows={3}
                            value={cancellationReason}
                            onChange={e => setCancellationReason(e.target.value)}
                            placeholder="Enter the reason for cancelling this order"
                            required
                            disabled={updatingOrderId !== null}
                          />
                        </label>

                        <div className="form-actions">
                          <button
                            type="submit"
                            className="primary-btn"
                            disabled={updatingOrderId !== null || !cancellationReason.trim()}
                          >
                            {updatingOrderId === order.id
                              ? 'Cancelling…'
                              : 'Confirm cancellation'}
                          </button>

                          <button
                            type="button"
                            className="secondary-btn"
                            disabled={updatingOrderId !== null}
                            onClick={() => {
                              setCancellingOrderId(null)
                              setCancellationReason('')
                              setError('')
                            }}
                          >
                            Go back
                          </button>
                        </div>
                      </form>
                    </div>
                  )}


                  {isExpanded && (
                    <div className="management-wide order-detail-panel">
                      <h3>Order items</h3>

                      {items.length === 0 ? (
                        <p className="management-empty">
                          No order items found.
                        </p>
                      ) : (
                        <div className="management-list">
                          {items.map(item => (
                            <div className="management-list-row" key={item.id}>
                              <div>
                                <strong>{item.item_name_snapshot}</strong>
                                <small>
                                  {item.variant_name_snapshot
                                    ? `${item.variant_name_snapshot} · `
                                    : ''}
                                  {item.quantity} ×{' '}
                                  {formatCurrency(Number(item.unit_price))}
                                </small>
                              </div>
                              <strong>
                                {formatCurrency(Number(item.line_total))}
                              </strong>
                            </div>
                          ))}
                        </div>
                      )}

                      {bill && (
                        <>
                          <h3>Bill details</h3>
                          <div className="access-summary">
                            <p><strong>Bill number:</strong> {bill.bill_number}</p>
                            <p><strong>Subtotal:</strong> {formatCurrency(Number(bill.subtotal))}</p>
                            <p><strong>Discount:</strong> {formatCurrency(Number(bill.discount_amount))}</p>
                            <p><strong>Tax:</strong> {formatCurrency(Number(bill.tax_amount))}</p>
                            <p><strong>Grand total:</strong> {formatCurrency(Number(bill.grand_total))}</p>
                            <p><strong>Bill status:</strong> {bill.status}</p>
                          </div>
                        </>
                      )}

                      <h3>Payment details</h3>

                      {orderPayments.length === 0 ? (
                        <p className="management-empty">
                          No payment records found.
                        </p>
                      ) : (
                        <div className="management-list">
                          {orderPayments.map(payment => (
                            <div className="management-list-row" key={payment.id}>
                              <div>
                                <strong>
                                  {payment.method.toUpperCase()} ·{' '}
                                  {payment.status}
                                </strong>
                                <small>
                                  {new Date(payment.paid_at).toLocaleString('en-IN')}
                                  {payment.reference_number
                                    ? ` · Ref: ${payment.reference_number}`
                                    : ''}
                                </small>
                              </div>
                              <strong>
                                {formatCurrency(Number(payment.amount))}
                              </strong>
                            </div>
                          ))}
                        </div>
                      )}

                      {order.notes && (
                        <p><strong>Notes:</strong> {order.notes}</p>
                      )}

                      {order.completed_at && (
                        <p>
                          <strong>Completed at:</strong>{' '}
                          {new Date(order.completed_at).toLocaleString('en-IN')}
                        </p>
                      )}

                      {order.cancellation_reason && (
                        <p>
                          <strong>Cancellation reason:</strong>{' '}
                          {order.cancellation_reason}
                        </p>
                      )}

                      <h3>Order status history</h3>

                      {statusHistory.filter(entry => entry.order_id === order.id).length === 0 ? (
                        <p className="management-empty">
                          No status history available.
                        </p>
                      ) : (
                        <div className="management-list">
                          {statusHistory
                            .filter(entry => entry.order_id === order.id)
                            .map(entry => (
                              <div className="management-list-row" key={entry.id}>
                                <div>
                                  <strong>
                                    {(entry.old_status ?? 'created').replace('_', ' ')}
                                    {' → '}
                                    {entry.new_status.replace('_', ' ')}
                                  </strong>

                                  <small>
                                    {new Date(entry.created_at).toLocaleString('en-IN')}
                                  </small>

                                  {entry.changed_by && (
                                    <small>Changed by: {entry.changed_by}</small>
                                  )}

                                  {entry.reason && (
                                    <small>Reason: {entry.reason}</small>
                                  )}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}


/* -------------------------------------------------------------------------- */
/* INVENTORY MANAGEMENT                                                      */
/* -------------------------------------------------------------------------- */

type InventoryItemRecord = {
  id: string
  name: string
  unit: string
  reorder_level: number
  is_active: boolean
  current_stock: number
}

type InventoryRecipeRecord = {
  id: string
  menu_item_id: string
  inventory_item_id: string
  quantity_per_serving: number
}

type InventoryMovementRecord = {
  id: string
  inventory_item_id: string
  movement_type: string
  quantity: number
  direction: number
  notes: string | null
  created_at: string
}

function InventoryManagement({ profile }: { profile: Profile }) {
  const canView = hasPermission(profile, 'inventory.view')
  const canManage = hasPermission(profile, 'inventory.manage')

  const [items, setItems] = useState<InventoryItemRecord[]>([])
  const [recipes, setRecipes] = useState<InventoryRecipeRecord[]>([])
  const [movements, setMovements] = useState<InventoryMovementRecord[]>([])
  const [menuItems, setMenuItems] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [itemName, setItemName] = useState('')
  const [unit, setUnit] = useState('kg')
  const [reorderLevel, setReorderLevel] = useState('0')

  const [adjustItemId, setAdjustItemId] = useState('')
  const [adjustDirection, setAdjustDirection] = useState<'1' | '-1'>('1')
  const [adjustQuantity, setAdjustQuantity] = useState('')
  const [adjustUnitCost, setAdjustUnitCost] = useState('')
  const [adjustNotes, setAdjustNotes] = useState('')

  const [recipeMenuId, setRecipeMenuId] = useState('')
  const [recipeInventoryId, setRecipeInventoryId] = useState('')
  const [recipeQuantity, setRecipeQuantity] = useState('')

  async function loadInventory() {
    if (!supabase || !canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    try {
      const [balanceResult, recipeResult, movementResult, menuResult] = await Promise.all([
        supabase
          .from('inventory_stock_balances')
          .select('inventory_item_id, name, unit, reorder_level, is_active, current_stock')
          .eq('restaurant_id', profile.restaurant_id)
          .order('name'),
        supabase
          .from('recipes')
          .select('id, menu_item_id, inventory_item_id, quantity_per_serving')
          .eq('restaurant_id', profile.restaurant_id),
        supabase
          .from('stock_movements')
          .select('id, inventory_item_id, movement_type, quantity, direction, notes, created_at')
          .eq('restaurant_id', profile.restaurant_id)
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('menu_items')
          .select('id, name')
          .eq('restaurant_id', profile.restaurant_id)
          .eq('is_active', true)
          .order('name'),
      ])

      if (balanceResult.error) throw balanceResult.error
      if (recipeResult.error) throw recipeResult.error
      if (movementResult.error) throw movementResult.error
      if (menuResult.error) throw menuResult.error

      setItems((balanceResult.data ?? []).map(row => ({
        id: row.inventory_item_id,
        name: row.name,
        unit: row.unit,
        reorder_level: Number(row.reorder_level ?? 0),
        is_active: row.is_active,
        current_stock: Number(row.current_stock ?? 0),
      })))
      setRecipes((recipeResult.data ?? []).map(row => ({
        ...row,
        quantity_per_serving: Number(row.quantity_per_serving),
      })))
      setMovements((movementResult.data ?? []).map(row => ({
        ...row,
        quantity: Number(row.quantity),
        direction: Number(row.direction),
      })))
      setMenuItems(menuResult.data ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInventory()
  }, [profile.restaurant_id, canView])

  function resetItemForm() {
    setEditingId(null)
    setItemName('')
    setUnit('kg')
    setReorderLevel('0')
  }

  async function saveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    const threshold = Number(reorderLevel)
    if (!itemName.trim() || !unit.trim() || !Number.isFinite(threshold) || threshold < 0) {
      setError('Enter a valid item name, unit and reorder level.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')
    try {
      const payload = {
        restaurant_id: profile.restaurant_id,
        name: itemName.trim(),
        unit: unit.trim(),
        reorder_level: threshold,
      }
      const result = editingId
        ? await supabase.from('inventory_items').update(payload)
            .eq('id', editingId).eq('restaurant_id', profile.restaurant_id)
        : await supabase.from('inventory_items').insert(payload)

      if (result.error) throw result.error
      setMessage(editingId ? 'Inventory item updated.' : 'Inventory item added.')
      resetItemForm()
      await loadInventory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save inventory item.')
    } finally {
      setBusy(false)
    }
  }

  async function deactivateItem(item: InventoryItemRecord) {
    if (!supabase || !canManage) return
    if (!window.confirm(`Deactivate "${item.name}"? Existing stock history will be retained.`)) return

    const { error } = await supabase.from('inventory_items')
      .update({ is_active: false })
      .eq('id', item.id)
      .eq('restaurant_id', profile.restaurant_id)

    if (error) {
      setError(error.message)
      return
    }
    setMessage(`${item.name} deactivated. Stock history was retained.`)
    await loadInventory()
  }

  async function saveAdjustment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    const quantity = Number(adjustQuantity)
    if (!adjustItemId || !Number.isFinite(quantity) || quantity <= 0) {
      setError('Select an item and enter a quantity greater than zero.')
      return
    }
    if (!adjustNotes.trim()) {
      setError('Please enter a reason for this stock adjustment.')
      return
    }
    const unitCost = Number(adjustUnitCost)
    if (adjustDirection === '1' && (!adjustUnitCost.trim() || !Number.isFinite(unitCost) || unitCost < 0)) {
      setError('Enter a valid unit cost for a stock increase.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError

      const { error: insertError } = await supabase.from('stock_movements').insert({
        restaurant_id: profile.restaurant_id,
        inventory_item_id: adjustItemId,
        movement_type: 'adjustment',
        quantity,
        ...(adjustDirection === '1' ? { unit_cost: unitCost } : {}),
        direction: Number(adjustDirection),
        notes: adjustNotes.trim(),
        reference_type: 'manual_adjustment',
        created_by: authData.user?.id ?? null,
      })
      if (insertError) throw insertError

      setMessage('Stock adjustment recorded.')
      setAdjustQuantity('')
      setAdjustUnitCost('')
      setAdjustNotes('')
      await loadInventory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record stock adjustment.')
    } finally {
      setBusy(false)
    }
  }

  async function saveRecipe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return

    const quantity = Number(recipeQuantity)
    if (!recipeMenuId || !recipeInventoryId || !Number.isFinite(quantity) || quantity <= 0) {
      setError('Select a menu item, an inventory item and a quantity greater than zero.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error } = await supabase.from('recipes').upsert({
        restaurant_id: profile.restaurant_id,
        menu_item_id: recipeMenuId,
        inventory_item_id: recipeInventoryId,
        quantity_per_serving: quantity,
      }, { onConflict: 'menu_item_id,inventory_item_id' })

      if (error) throw error
      setMessage('Recipe ingredient saved.')
      setRecipeQuantity('')
      await loadInventory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save recipe ingredient.')
    } finally {
      setBusy(false)
    }
  }

  async function removeRecipe(recipe: InventoryRecipeRecord) {
    if (!supabase || !canManage) return
    if (!window.confirm('Remove this ingredient mapping from the recipe?')) return

    const { error } = await supabase.from('recipes')
      .delete()
      .eq('id', recipe.id)
      .eq('restaurant_id', profile.restaurant_id)

    if (error) {
      setError(error.message)
      return
    }
    setMessage('Recipe ingredient removed.')
    await loadInventory()
  }

  const activeItems = items.filter(item => showInactive || item.is_active)
  const lowStockCount = items.filter(item => item.is_active && item.current_stock <= item.reorder_level).length
  const movementItemName = (id: string) => items.find(item => item.id === id)?.name ?? 'Inventory item'
  const menuItemName = (id: string) => menuItems.find(item => item.id === id)?.name ?? 'Menu item'

  if (!canView) {
    return <div className="notice error-notice">You do not have permission to view inventory.</div>
  }

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">STOCK CONTROL</span>
          <h1>Inventory</h1>
          <p className="muted">Track stock levels, record corrections and configure recipe ingredients.</p>
        </div>
        <button className="secondary-btn" onClick={loadInventory}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      <div className="inventory-stat-grid">
        <article className="inventory-stat">
          <span>Active ingredients</span>
          <strong>{items.filter(item => item.is_active).length}</strong>
        </article>
        <article className="inventory-stat">
          <span>Low / reorder stock</span>
          <strong className={lowStockCount > 0 ? 'inventory-warning' : ''}>{lowStockCount}</strong>
        </article>
        <article className="inventory-stat">
          <span>Recent movements</span>
          <strong>{movements.length}</strong>
        </article>
      </div>

      {loading ? (
        <div className="panel management-empty">Loading inventory…</div>
      ) : (
        <>
          {canManage && (
            <div className="management-grid inventory-forms-grid">
              <section className="panel management-panel">
                <div className="management-panel-heading">
                  <div>
                    <h2>{editingId ? 'Edit inventory item' : 'Add inventory item'}</h2>
                    <p className="muted">Create an ingredient or stock item.</p>
                  </div>
                  <Package size={20} />
                </div>
                <form className="management-form" onSubmit={saveItem}>
                  <label>
                    Item name *
                    <input value={itemName} onChange={e => setItemName(e.target.value)}
                      required placeholder="e.g. Basmati rice" />
                  </label>
                  <label>
                    Unit *
                    <input value={unit} onChange={e => setUnit(e.target.value)} required
                      placeholder="e.g. kg, litre, piece" />
                  </label>
                  <label>
                    Reorder level *
                    <input type="number" min="0" step="0.001" value={reorderLevel}
                      onChange={e => setReorderLevel(e.target.value)} required />
                  </label>
                  <div className="form-actions">
                    <button className="primary-btn" disabled={busy}>
                      {editingId ? 'Update item' : 'Add item'}
                    </button>
                    {editingId && <button type="button" className="secondary-btn" onClick={resetItemForm}>Cancel</button>}
                  </div>
                </form>
              </section>

              <section className="panel management-panel">
                <div className="management-panel-heading">
                  <div>
                    <h2>Record stock adjustment</h2>
                    <p className="muted">Use for opening stock, corrections, damage or count differences.</p>
                  </div>
                  <RefreshCw size={20} />
                </div>
                <form className="management-form" onSubmit={saveAdjustment}>
                  <label>
                    Inventory item *
                    <select value={adjustItemId} onChange={e => setAdjustItemId(e.target.value)} required>
                      <option value="">Select item</option>
                      {items.filter(item => item.is_active).map(item =>
                        <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>
                      )}
                    </select>
                  </label>
                  <label>
                    Adjustment type *
                    <select value={adjustDirection} onChange={e => setAdjustDirection(e.target.value as '1' | '-1')}>
                      <option value="1">Increase stock</option>
                      <option value="-1">Decrease stock</option>
                    </select>
                  </label>
                  <label>
                    Quantity *
                    <input type="number" min="0.001" step="0.001" value={adjustQuantity}
                      onChange={e => setAdjustQuantity(e.target.value)} required placeholder="0.000" />
                  </label>
                  {adjustDirection === '1' ? (
                    <label>
                      Unit cost per {items.find(item => item.id === adjustItemId)?.unit ?? 'unit'} (₹) *
                      <input type="number" min="0" step="0.01" value={adjustUnitCost}
                        onChange={e => setAdjustUnitCost(e.target.value)} required placeholder="0.00" />
                    </label>
                  ) : (
                    <p className="muted">Stock decreases use the current weighted-average cost automatically.</p>
                  )}
                  <label>
                    Reason / notes *
                    <input value={adjustNotes} onChange={e => setAdjustNotes(e.target.value)}
                      required placeholder="e.g. Opening stock / physical count" />
                  </label>
                  <div className="form-actions">
                    <button className="primary-btn" disabled={busy}>Record adjustment</button>
                  </div>
                </form>
              </section>

              <section className="panel management-panel inventory-recipe-panel">
                <div className="management-panel-heading">
                  <div>
                    <h2>Recipe ingredients</h2>
                    <p className="muted">Define the quantity of each ingredient used per menu serving.</p>
                  </div>
                  <ChefHat size={20} />
                </div>
                <form className="management-form inventory-recipe-form" onSubmit={saveRecipe}>
                  <label>
                    Menu item *
                    <select value={recipeMenuId} onChange={e => setRecipeMenuId(e.target.value)} required>
                      <option value="">Select menu item</option>
                      {menuItems.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <label>
                    Ingredient *
                    <select value={recipeInventoryId} onChange={e => setRecipeInventoryId(e.target.value)} required>
                      <option value="">Select ingredient</option>
                      {items.filter(item => item.is_active).map(item =>
                        <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>
                      )}
                    </select>
                  </label>
                  <label>
                    Quantity per serving *
                    <input type="number" min="0.001" step="0.001" value={recipeQuantity}
                      onChange={e => setRecipeQuantity(e.target.value)} required placeholder="e.g. 0.25" />
                  </label>
                  <div className="form-actions">
                    <button className="primary-btn" disabled={busy}>Save ingredient</button>
                  </div>
                </form>
                <div className="management-list">
                  {recipes.map(recipe => {
                    const ingredient = items.find(item => item.id === recipe.inventory_item_id)
                    return (
                      <div className="management-list-row" key={recipe.id}>
                        <div>
                          <strong>{menuItemName(recipe.menu_item_id)}</strong>
                          <small>{ingredient?.name ?? 'Ingredient'} · {recipe.quantity_per_serving} {ingredient?.unit ?? ''} per serving</small>
                        </div>
                        <button className="small-icon-btn danger-icon" title="Remove recipe ingredient"
                          onClick={() => removeRecipe(recipe)}><Trash2 size={14} /></button>
                      </div>
                    )
                  })}
                  {recipes.length === 0 && <p className="management-empty">No recipe ingredients configured yet.</p>}
                </div>
              </section>
            </div>
          )}

          <section className="panel management-panel management-wide">
            <div className="management-panel-heading">
              <div>
                <h2>Stock on hand</h2>
                <p className="muted">Current quantity is calculated from the stock movement ledger.</p>
              </div>
              <label className="inline-checkbox">
                <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} />
                Show inactive
              </label>
            </div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>ITEM</th><th>UNIT</th><th>CURRENT STOCK</th><th>REORDER LEVEL</th><th>STATUS</th>{canManage && <th>ACTIONS</th>}</tr></thead>
                <tbody>
                  {activeItems.map(item => {
                    const low = item.current_stock <= item.reorder_level
                    return (
                      <tr key={item.id}>
                        <td className="item-name">{item.name}</td>
                        <td>{item.unit}</td>
                        <td className="amount">{item.current_stock.toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td>
                        <td>{item.reorder_level}</td>
                        <td><span className={`status ${!item.is_active ? 'cancelled' : low ? 'open' : 'completed'}`}>
                          {!item.is_active ? 'Inactive' : low ? 'Low stock' : 'In stock'}
                        </span></td>
                        {canManage && <td><div className="row-actions">
                          {item.is_active && <button className="small-icon-btn" title="Edit item" onClick={() => {
                            setEditingId(item.id)
                            setItemName(item.name)
                            setUnit(item.unit)
                            setReorderLevel(String(item.reorder_level))
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}><Pencil size={14} /></button>}
                          {item.is_active && <button className="small-icon-btn danger-icon" title="Deactivate item"
                            onClick={() => deactivateItem(item)}><Power size={14} /></button>}
                        </div></td>}
                      </tr>
                    )
                  })}
                  {activeItems.length === 0 && <tr><td colSpan={canManage ? 6 : 5} className="empty-table">No inventory items found.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel management-panel management-wide">
            <div className="management-panel-heading">
              <div>
                <h2>Recent stock movements</h2>
                <p className="muted">Latest 30 ledger entries. Stock history is retained.</p>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>DATE</th><th>ITEM</th><th>MOVEMENT</th><th>QUANTITY</th><th>NOTES</th></tr></thead>
                <tbody>
                  {movements.map(movement => (
                    <tr key={movement.id}>
                      <td>{new Date(movement.created_at).toLocaleString('en-IN')}</td>
                      <td className="item-name">{movementItemName(movement.inventory_item_id)}</td>
                      <td>{movement.movement_type.replace('_', ' ')}</td>
                      <td className={movement.direction > 0 ? 'inventory-in' : 'inventory-out'}>
                        {movement.direction > 0 ? '+' : '−'}{movement.quantity}
                      </td>
                      <td>{movement.notes || '—'}</td>
                    </tr>
                  ))}
                  {movements.length === 0 && <tr><td colSpan={5} className="empty-table">No stock movements recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* PURCHASE MANAGEMENT                                                      */
/* -------------------------------------------------------------------------- */

type SupplierRecord = {
  id: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  is_active: boolean
}

type PurchaseInventoryOption = {
  id: string
  name: string
  unit: string
  is_active: boolean
}

type PurchaseLineDraft = {
  inventory_item_id: string
  quantity: string
  unit_cost: string
}

type PurchaseRecord = {
  id: string
  supplier_id: string | null
  supplier_invoice_number: string | null
  purchase_date: string
  subtotal: number
  tax_amount: number
  total_amount: number
  payment_status: 'unpaid' | 'partial' | 'paid'
  notes: string | null
  status: 'active' | 'cancelled'
  received_at: string | null
  created_at: string
  cancellation_reason: string | null
}

type PurchaseItemRecord = {
  id: string
  purchase_id: string
  inventory_item_id: string
  quantity: number
  unit_cost: number
  line_total: number
}

function PurchaseManagement({ profile }: { profile: Profile }) {
  const localDateForInput = () => {
    const date = new Date()
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
    return date.toISOString().slice(0, 10)
  }
  const canManage = hasPermission(profile, 'purchases.manage')
  const canReceive = canManage && hasPermission(profile, 'inventory.manage')

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [inventoryItems, setInventoryItems] = useState<PurchaseInventoryOption[]>([])
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([])
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItemRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [supplierEditingId, setSupplierEditingId] = useState<string | null>(null)
  const [supplierName, setSupplierName] = useState('')
  const [supplierPhone, setSupplierPhone] = useState('')
  const [supplierEmail, setSupplierEmail] = useState('')
  const [supplierAddress, setSupplierAddress] = useState('')

  const [purchaseEditingId, setPurchaseEditingId] = useState<string | null>(null)
  const [supplierId, setSupplierId] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(localDateForInput())
  const [taxAmount, setTaxAmount] = useState('0')
  const [paymentStatus, setPaymentStatus] = useState<'unpaid' | 'partial' | 'paid'>('unpaid')
  const [purchaseNotes, setPurchaseNotes] = useState('')
  const [lineItems, setLineItems] = useState<PurchaseLineDraft[]>([
    { inventory_item_id: '', quantity: '1', unit_cost: '0' },
  ])

  async function loadPurchases() {
    if (!supabase || !canManage) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [supplierResult, inventoryResult, purchaseResult] = await Promise.all([
        supabase.from('suppliers')
          .select('id, name, phone, email, address, is_active')
          .eq('restaurant_id', profile.restaurant_id)
          .order('name'),
        supabase.from('inventory_items')
          .select('id, name, unit, is_active')
          .eq('restaurant_id', profile.restaurant_id)
          .order('name'),
        supabase.from('purchases')
          .select('id, supplier_id, supplier_invoice_number, purchase_date, subtotal, tax_amount, total_amount, payment_status, notes, status, received_at, created_at, cancellation_reason')
          .eq('restaurant_id', profile.restaurant_id)
          .order('purchase_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(100),
      ])
      if (supplierResult.error) throw supplierResult.error
      if (inventoryResult.error) throw inventoryResult.error
      if (purchaseResult.error) throw purchaseResult.error

      const purchaseRows = (purchaseResult.data ?? []).map((row: any) => ({
        ...row,
        subtotal: Number(row.subtotal ?? 0),
        tax_amount: Number(row.tax_amount ?? 0),
        total_amount: Number(row.total_amount ?? 0),
      })) as PurchaseRecord[]
      const purchaseIds = purchaseRows.map(row => row.id)
      let itemRows: PurchaseItemRecord[] = []
      if (purchaseIds.length > 0) {
        const itemResult = await supabase.from('purchase_items')
          .select('id, purchase_id, inventory_item_id, quantity, unit_cost, line_total')
          .in('purchase_id', purchaseIds)
        if (itemResult.error) throw itemResult.error
        itemRows = (itemResult.data ?? []).map((row: any) => ({
          ...row,
          quantity: Number(row.quantity),
          unit_cost: Number(row.unit_cost),
          line_total: Number(row.line_total),
        })) as PurchaseItemRecord[]
      }
      setSuppliers((supplierResult.data ?? []) as SupplierRecord[])
      setInventoryItems((inventoryResult.data ?? []) as PurchaseInventoryOption[])
      setPurchases(purchaseRows)
      setPurchaseItems(itemRows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load purchases.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPurchases()
  }, [profile.restaurant_id, canManage])

  function resetSupplierForm() {
    setSupplierEditingId(null)
    setSupplierName('')
    setSupplierPhone('')
    setSupplierEmail('')
    setSupplierAddress('')
  }

  async function saveSupplier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return
    if (!supplierName.trim()) {
      setError('Enter a supplier name.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const payload = {
        restaurant_id: profile.restaurant_id,
        name: supplierName.trim(),
        phone: supplierPhone.trim() || null,
        email: supplierEmail.trim() || null,
        address: supplierAddress.trim() || null,
      }
      const result = supplierEditingId
        ? await supabase.from('suppliers').update(payload)
            .eq('id', supplierEditingId).eq('restaurant_id', profile.restaurant_id)
        : await supabase.from('suppliers').insert(payload)
      if (result.error) throw result.error
      setMessage(supplierEditingId ? 'Supplier updated.' : 'Supplier added.')
      resetSupplierForm()
      await loadPurchases()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save supplier.')
    } finally {
      setBusy(false)
    }
  }

  function editSupplier(supplier: SupplierRecord) {
    setSupplierEditingId(supplier.id)
    setSupplierName(supplier.name)
    setSupplierPhone(supplier.phone ?? '')
    setSupplierEmail(supplier.email ?? '')
    setSupplierAddress(supplier.address ?? '')
  }

  async function deactivateSupplier(supplier: SupplierRecord) {
    if (!supabase || !canManage) return
    if (!window.confirm(`Deactivate supplier "${supplier.name}"? Existing purchase history will be retained.`)) return
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await supabase.from('suppliers')
        .update({ is_active: false })
        .eq('id', supplier.id)
        .eq('restaurant_id', profile.restaurant_id)
      if (updateError) throw updateError
      setMessage(`${supplier.name} deactivated. Purchase history was retained.`)
      await loadPurchases()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deactivate supplier.')
    } finally {
      setBusy(false)
    }
  }

  function resetPurchaseForm() {
    setPurchaseEditingId(null)
    setSupplierId('')
    setInvoiceNumber('')
    setPurchaseDate(localDateForInput())
    setTaxAmount('0')
    setPaymentStatus('unpaid')
    setPurchaseNotes('')
    setLineItems([{ inventory_item_id: '', quantity: '1', unit_cost: '0' }])
  }

  function updateLineItem(index: number, field: keyof PurchaseLineDraft, value: string) {
    setLineItems(current => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [field]: value } : item
    ))
  }

  const subtotal = lineItems.reduce((sum, item) => {
    const quantity = Number(item.quantity)
    const cost = Number(item.unit_cost)
    return sum + (Number.isFinite(quantity) && Number.isFinite(cost) ? quantity * cost : 0)
  }, 0)
  const parsedTax = Number(taxAmount)
  const safeTax = Number.isFinite(parsedTax) && parsedTax >= 0 ? parsedTax : 0
  const total = subtotal + safeTax

  async function savePurchase(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return
    if (inventoryItems.filter(item => item.is_active).length === 0) {
      setError('Add an active inventory item before creating a purchase.')
      return
    }
    if (lineItems.length === 0 || lineItems.some(item =>
      !item.inventory_item_id || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 ||
      !Number.isFinite(Number(item.unit_cost)) || Number(item.unit_cost) < 0
    )) {
      setError('Select an inventory item and enter valid quantity and unit cost for every line.')
      return
    }
    if (!Number.isFinite(parsedTax) || parsedTax < 0) {
      setError('Enter a valid non-negative tax amount.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error: saveError } = await supabase.rpc('save_purchase', {
        p_restaurant_id: profile.restaurant_id,
        p_purchase_id: purchaseEditingId,
        p_supplier_id: supplierId || null,
        p_supplier_invoice_number: invoiceNumber.trim() || null,
        p_purchase_date: purchaseDate,
        p_tax_amount: parsedTax,
        p_payment_status: paymentStatus,
        p_notes: purchaseNotes.trim() || null,
        p_items: lineItems.map(item => ({
          inventory_item_id: item.inventory_item_id,
          quantity: Number(item.quantity),
          unit_cost: Number(item.unit_cost),
        })),
      })
      if (saveError) throw saveError
      setMessage(purchaseEditingId ? 'Purchase updated successfully.' : 'Purchase created successfully.')
      resetPurchaseForm()
      await loadPurchases()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save purchase.')
    } finally {
      setBusy(false)
    }
  }

  function editPurchase(purchase: PurchaseRecord) {
    const rows = purchaseItems.filter(item => item.purchase_id === purchase.id)
    setPurchaseEditingId(purchase.id)
    setSupplierId(purchase.supplier_id ?? '')
    setInvoiceNumber(purchase.supplier_invoice_number ?? '')
    setPurchaseDate(purchase.purchase_date)
    setTaxAmount(String(purchase.tax_amount))
    setPaymentStatus(purchase.payment_status)
    setPurchaseNotes(purchase.notes ?? '')
    setLineItems(rows.map(item => ({
      inventory_item_id: item.inventory_item_id,
      quantity: String(item.quantity),
      unit_cost: String(item.unit_cost),
    })))
    if (rows.length === 0) setLineItems([{ inventory_item_id: '', quantity: '1', unit_cost: '0' }])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function receivePurchase(purchase: PurchaseRecord) {
    if (!supabase || !canReceive) return
    if (!window.confirm(`Receive purchase ${purchase.supplier_invoice_number || purchase.id.slice(0, 8)}? This will add its quantities to inventory and cannot be repeated.`)) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error: receiveError } = await supabase.rpc('receive_purchase', {
        p_purchase_id: purchase.id,
      })
      if (receiveError) throw receiveError
      setMessage('Purchase received. Inventory stock has been updated.')
      await loadPurchases()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to receive purchase.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelPurchase(purchase: PurchaseRecord) {
    if (!supabase || !canManage) return
    const reason = window.prompt('Enter the reason for cancelling this purchase:')
    if (!reason?.trim()) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error: cancelError } = await supabase.rpc('cancel_purchase', {
        p_purchase_id: purchase.id,
        p_reason: reason.trim(),
      })
      if (cancelError) throw cancelError
      setMessage('Purchase cancelled. Its records have been retained.')
      await loadPurchases()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel purchase.')
    } finally {
      setBusy(false)
    }
  }

  const supplierNameFor = (id: string | null) =>
    suppliers.find(supplier => supplier.id === id)?.name ?? '—'
  const inventoryNameFor = (id: string) =>
    inventoryItems.find(item => item.id === id)?.name ?? 'Inventory item'
  const itemsForPurchase = (purchaseId: string) =>
    purchaseItems.filter(item => item.purchase_id === purchaseId)

  if (!canManage) {
    return <div className="notice error-notice">You do not have permission to manage purchases.</div>
  }

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">PURCHASING & SUPPLIERS</span>
          <h1>Purchase Management</h1>
          <p className="muted">Record supplier purchases, receive stock and retain a complete purchase history.</p>
        </div>
        <button className="secondary-btn" onClick={loadPurchases} disabled={busy}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      <div className="inventory-stat-grid">
        <article className="inventory-stat"><span>Total purchases</span><strong>{purchases.length}</strong></article>
        <article className="inventory-stat"><span>Awaiting receipt</span><strong>{purchases.filter(p => p.status === 'active' && !p.received_at).length}</strong></article>
        <article className="inventory-stat"><span>Received purchases</span><strong>{purchases.filter(p => Boolean(p.received_at)).length}</strong></article>
      </div>

      {loading ? <div className="panel management-empty">Loading purchase management…</div> : (
        <>
          <div className="management-grid inventory-forms-grid">
            <section className="panel management-panel">
              <div className="management-panel-heading">
                <div><h2>{supplierEditingId ? 'Edit supplier' : 'Add supplier'}</h2><p className="muted">Supplier records are retained for purchase history.</p></div>
                <Truck size={20} />
              </div>
              <form className="management-form" onSubmit={saveSupplier}>
                <label>Supplier name<input value={supplierName} onChange={e => setSupplierName(e.target.value)} required placeholder="Supplier or business name" /></label>
                <label>Phone<input value={supplierPhone} onChange={e => setSupplierPhone(e.target.value)} placeholder="Phone number" /></label>
                <label>Email<input type="email" value={supplierEmail} onChange={e => setSupplierEmail(e.target.value)} placeholder="Email address" /></label>
                <label>Address<textarea value={supplierAddress} onChange={e => setSupplierAddress(e.target.value)} rows={2} placeholder="Supplier address" /></label>
                <div className="form-actions">
                  <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Saving…' : supplierEditingId ? 'Update supplier' : 'Add supplier'}</button>
                  {supplierEditingId && <button className="secondary-btn" type="button" onClick={resetSupplierForm}>Cancel edit</button>}
                </div>
              </form>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>SUPPLIER</th><th>CONTACT</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
                  <tbody>
                    {suppliers.map(supplier => <tr key={supplier.id}>
                      <td className="item-name">{supplier.name}<small>{supplier.email || supplier.address || ''}</small></td>
                      <td>{supplier.phone || '—'}</td>
                      <td><span className={`status ${supplier.is_active ? 'completed' : 'cancelled'}`}>{supplier.is_active ? 'Active' : 'Inactive'}</span></td>
                      <td><div className="row-actions">
                        {supplier.is_active && <button className="small-icon-btn" title="Edit supplier" onClick={() => editSupplier(supplier)}><Pencil size={14} /></button>}
                        {supplier.is_active && <button className="small-icon-btn danger-icon" title="Deactivate supplier" onClick={() => deactivateSupplier(supplier)} disabled={busy}><Power size={14} /></button>}
                      </div></td>
                    </tr>)}
                    {suppliers.length === 0 && <tr><td colSpan={4} className="empty-table">No suppliers added yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel management-panel">
              <div className="management-panel-heading">
                <div><h2>{purchaseEditingId ? 'Edit purchase' : 'Create purchase'}</h2><p className="muted">Received purchases are locked to protect stock history.</p></div>
                <FileText size={20} />
              </div>
              <form className="management-form" onSubmit={savePurchase}>
                <label>Supplier<select value={supplierId} onChange={e => setSupplierId(e.target.value)}>
                  <option value="">Select supplier (optional)</option>
                  {suppliers.filter(s => s.is_active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select></label>
                <label>Supplier invoice number<input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="Invoice / bill number" /></label>
                <label>Purchase date<input type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} required /></label>
                <label>Payment status<select value={paymentStatus} onChange={e => setPaymentStatus(e.target.value as 'unpaid' | 'partial' | 'paid')}>
                  <option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option>
                </select></label>
                <div className="purchase-lines-heading"><strong>Purchase items</strong><button className="secondary-btn" type="button" onClick={() => setLineItems(current => [...current, { inventory_item_id: '', quantity: '1', unit_cost: '0' }])}><Plus size={14} /> Add item</button></div>
                {lineItems.map((item, index) => <div className="purchase-line-row" key={index}>
                  <label>Inventory item<select value={item.inventory_item_id} onChange={e => updateLineItem(index, 'inventory_item_id', e.target.value)} required>
                    <option value="">Select item</option>
                    {inventoryItems.filter(option => option.is_active).map(option => <option key={option.id} value={option.id}>{option.name} ({option.unit})</option>)}
                  </select></label>
                  <label>Quantity<input type="number" min="0.001" step="0.001" value={item.quantity} onChange={e => updateLineItem(index, 'quantity', e.target.value)} required /></label>
                  <label>Unit cost (₹)<input type="number" min="0" step="0.01" value={item.unit_cost} onChange={e => updateLineItem(index, 'unit_cost', e.target.value)} required /></label>
                  <button className="small-icon-btn danger-icon" type="button" title="Remove line" disabled={lineItems.length === 1} onClick={() => setLineItems(current => current.filter((_, i) => i !== index))}><Trash2 size={14} /></button>
                </div>)}
                <label>Tax amount (₹)<input type="number" min="0" step="0.01" value={taxAmount} onChange={e => setTaxAmount(e.target.value)} /></label>
                <label>Notes<textarea rows={2} value={purchaseNotes} onChange={e => setPurchaseNotes(e.target.value)} placeholder="Optional notes" /></label>
                <div className="purchase-total-summary">
                  <div><span>Subtotal</span><strong>{formatCurrency(subtotal)}</strong></div>
                  <div><span>Tax</span><strong>{formatCurrency(safeTax)}</strong></div>
                  <div className="purchase-grand-total"><span>Total</span><strong>{formatCurrency(total)}</strong></div>
                </div>
                <div className="form-actions">
                  <button className="primary-btn" type="submit" disabled={busy || inventoryItems.filter(item => item.is_active).length === 0}>{busy ? 'Saving…' : purchaseEditingId ? 'Update purchase' : 'Save purchase'}</button>
                  {purchaseEditingId && <button className="secondary-btn" type="button" onClick={resetPurchaseForm}>Cancel edit</button>}
                </div>
              </form>
            </section>
          </div>

          <section className="panel management-panel management-wide">
            <div className="management-panel-heading">
              <div><h2>Purchase history</h2><p className="muted">Latest 100 purchases. Records are retained; received purchases cannot be edited or cancelled.</p></div>
            </div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>DATE / INVOICE</th><th>SUPPLIER</th><th>ITEMS</th><th>TOTAL</th><th>PAYMENT</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
                <tbody>
                  {purchases.map(purchase => {
                    const rows = itemsForPurchase(purchase.id)
                    const received = Boolean(purchase.received_at)
                    const itemSummary = rows.map(row => `${inventoryNameFor(row.inventory_item_id)} × ${row.quantity}`).join(', ')
                    return <tr key={purchase.id}>
                      <td>{new Date(`${purchase.purchase_date}T00:00:00`).toLocaleDateString('en-IN')}<small>{purchase.supplier_invoice_number || `#${purchase.id.slice(0, 8)}`}</small></td>
                      <td>{supplierNameFor(purchase.supplier_id)}</td>
                      <td className="purchase-items-cell">{itemSummary || 'No items'}</td>
                      <td className="amount">{formatCurrency(purchase.total_amount)}</td>
                      <td><span className="status">{purchase.payment_status}</span></td>
                      <td><span className={`status ${purchase.status === 'cancelled' ? 'cancelled' : received ? 'completed' : 'open'}`}>{purchase.status === 'cancelled' ? 'Cancelled' : received ? 'Received' : 'Awaiting receipt'}</span>
                        {received && <small>{new Date(purchase.received_at!).toLocaleString('en-IN')}</small>}
                        {purchase.cancellation_reason && <small>Reason: {purchase.cancellation_reason}</small>}
                      </td>
                      <td><div className="row-actions">
                        {purchase.status === 'active' && !received && <button className="small-icon-btn" title="Edit purchase" onClick={() => editPurchase(purchase)}><Pencil size={14} /></button>}
                        {purchase.status === 'active' && !received && canReceive && <button className="small-icon-btn" title="Receive stock" disabled={busy} onClick={() => receivePurchase(purchase)}><CheckCircle2 size={14} /></button>}
                        {purchase.status === 'active' && !received && <button className="small-icon-btn danger-icon" title="Cancel purchase" disabled={busy} onClick={() => cancelPurchase(purchase)}><Ban size={14} /></button>}
                      </div></td>
                    </tr>
                  })}
                  {purchases.length === 0 && <tr><td colSpan={7} className="empty-table">No purchases recorded yet. Create your first purchase above.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}


/* -------------------------------------------------------------------------- */
/* EXPENSE MANAGEMENT                                                         */
/* -------------------------------------------------------------------------- */

type ExpenseCategoryRecord = {
  id: string
  name: string
  is_active: boolean
}

type ExpenseRecord = {
  id: string
  category_id: string | null
  description: string
  amount: number
  expense_date: string
  payment_method: 'cash' | 'upi' | 'card' | 'other' | null
  receipt_path: string | null
  created_at: string
  status: 'active' | 'cancelled'
  cancelled_at: string | null
  cancellation_reason: string | null
}

function ExpenseManagement({ profile }: { profile: Profile }) {
  const canManage = hasPermission(profile, 'expenses.manage')
  const canView = hasPermission(profile, 'expenses.view')
  const today = () => {
    const date = new Date()
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
    return date.toISOString().slice(0, 10)
  }

  const [categories, setCategories] = useState<ExpenseCategoryRecord[]>([])
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [expenseDate, setExpenseDate] = useState(today())
  const [categoryId, setCategoryId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'other'>('cash')
  const [receiptPath, setReceiptPath] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [categoryName, setCategoryName] = useState('')
  const [categoryEditingId, setCategoryEditingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('active')

  async function loadExpenses() {
    if (!supabase || !canView) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [categoryResult, expenseResult] = await Promise.all([
        supabase.from('expense_categories')
          .select('id, name, is_active')
          .eq('restaurant_id', profile.restaurant_id)
          .order('name'),
        supabase.from('expenses')
          .select('id, category_id, description, amount, expense_date, payment_method, receipt_path, created_at, status, cancelled_at, cancellation_reason')
          .eq('restaurant_id', profile.restaurant_id)
          .order('expense_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(500),
      ])
      if (categoryResult.error) throw categoryResult.error
      if (expenseResult.error) throw expenseResult.error
      setCategories((categoryResult.data ?? []) as ExpenseCategoryRecord[])
      setExpenses((expenseResult.data ?? []).map((row: any) => ({
        ...row,
        amount: Number(row.amount ?? 0),
        status: row.status ?? 'active',
      })) as ExpenseRecord[])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load expenses.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadExpenses() }, [profile.restaurant_id, canView])

  function resetExpenseForm() {
    setEditingId(null)
    setDescription('')
    setAmount('')
    setExpenseDate(today())
    setCategoryId('')
    setPaymentMethod('cash')
    setReceiptPath('')
    setReceiptFile(null)
  }

  async function openExpenseReceipt(path: string) {
    if (!supabase || !path) return
    if (/^https?:\/\//i.test(path)) {
      window.open(path, '_blank', 'noopener,noreferrer')
      return
    }
    const { data, error: urlError } = await supabase.storage.from('expense-receipts').createSignedUrl(path, 60)
    if (urlError) {
      setError(urlError.message)
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  async function saveExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return
    const numericAmount = Number(amount)
    if (!description.trim()) return setError('Enter an expense description.')
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return setError('Enter an amount greater than zero.')
    if (!expenseDate) return setError('Select the expense date.')
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (receiptFile && (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(receiptFile.type) || receiptFile.size > 10 * 1024 * 1024)) {
        throw new Error('Receipt must be a JPG, PNG, WebP or PDF file up to 10 MB.')
      }
      const expenseId = editingId || crypto.randomUUID()
      let savedReceiptPath = receiptPath.trim() || null
      let uploadedReceiptPath: string | null = null
      if (receiptFile) {
        const safeFileName = receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100)
        uploadedReceiptPath = `${profile.restaurant_id}/${expenseId}/${Date.now()}-${safeFileName}`
        const { error: uploadError } = await supabase.storage.from('expense-receipts').upload(
          uploadedReceiptPath, receiptFile, { contentType: receiptFile.type, upsert: false }
        )
        if (uploadError) throw uploadError
        savedReceiptPath = uploadedReceiptPath
      }
      const payload = {
        restaurant_id: profile.restaurant_id,
        category_id: categoryId || null,
        description: description.trim(),
        amount: numericAmount,
        expense_date: expenseDate,
        payment_method: paymentMethod,
        receipt_path: savedReceiptPath,
      }
      const result = editingId
        ? await supabase.from('expenses').update(payload)
            .eq('id', editingId).eq('restaurant_id', profile.restaurant_id).eq('status', 'active')
        : await supabase.from('expenses').insert({ ...payload, id: expenseId, created_by: (await supabase.auth.getUser()).data.user?.id ?? null })
      if (result.error) {
        if (uploadedReceiptPath) await supabase.storage.from('expense-receipts').remove([uploadedReceiptPath])
        throw result.error
      }
      if (receiptFile && receiptPath && receiptPath !== uploadedReceiptPath && !receiptPath.startsWith('http')) {
        await supabase.storage.from('expense-receipts').remove([receiptPath])
      }
      setMessage(editingId ? 'Expense updated.' : 'Expense recorded.')
      resetExpenseForm()
      await loadExpenses()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.')
    } finally {
      setBusy(false)
    }
  }

  function editExpense(expense: ExpenseRecord) {
    if (!canManage || expense.status !== 'active') return
    setEditingId(expense.id)
    setDescription(expense.description)
    setAmount(String(expense.amount))
    setExpenseDate(expense.expense_date)
    setCategoryId(expense.category_id ?? '')
    setPaymentMethod(expense.payment_method ?? 'cash')
    setReceiptPath(expense.receipt_path ?? '')
    setReceiptFile(null)
    setError('')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function cancelExpense(expense: ExpenseRecord) {
    if (!supabase || !canManage || expense.status !== 'active') return
    const reason = window.prompt(`Enter a cancellation reason for “${expense.description}”:`, 'Entered by mistake')
    if (reason === null) return
    if (!reason.trim()) {
      setError('A cancellation reason is required.')
      return
    }
    if (!window.confirm('Cancel this expense? It will remain in expense history.')) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError
      const { error: updateError } = await supabase.from('expenses')
        .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancelled_by: userData.user?.id ?? null, cancellation_reason: reason.trim() })
        .eq('id', expense.id).eq('restaurant_id', profile.restaurant_id).eq('status', 'active')
      if (updateError) throw updateError
      setMessage('Expense cancelled. Its history has been retained.')
      if (editingId === expense.id) resetExpenseForm()
      await loadExpenses()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel expense.')
    } finally {
      setBusy(false)
    }
  }

  async function saveCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return
    if (!categoryName.trim()) return setError('Enter a category name.')
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = categoryEditingId
        ? await supabase.from('expense_categories').update({ name: categoryName.trim() }).eq('id', categoryEditingId).eq('restaurant_id', profile.restaurant_id)
        : await supabase.from('expense_categories').insert({ restaurant_id: profile.restaurant_id, name: categoryName.trim(), is_active: true })
      if (result.error) throw result.error
      setCategoryName('')
      setCategoryEditingId(null)
      setMessage(categoryEditingId ? 'Expense category updated.' : 'Expense category added.')
      await loadExpenses()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category. Category names must be unique.')
    } finally {
      setBusy(false)
    }
  }

  async function deactivateCategory(category: ExpenseCategoryRecord) {
    if (!supabase || !canManage) return
    if (!window.confirm(`Deactivate “${category.name}”? Existing expenses will retain this category.`)) return
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await supabase.from('expense_categories')
        .update({ is_active: false }).eq('id', category.id).eq('restaurant_id', profile.restaurant_id)
      if (updateError) throw updateError
      setMessage(`Category “${category.name}” deactivated.`)
      await loadExpenses()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deactivate category.')
    } finally {
      setBusy(false)
    }
  }

  const categoryNameFor = (id: string | null) => categories.find(category => category.id === id)?.name ?? 'Uncategorised'
  const activeExpenses = expenses.filter(expense => expense.status === 'active')
  const todayTotal = activeExpenses.filter(expense => expense.expense_date === today()).reduce((sum, expense) => sum + expense.amount, 0)
  const monthPrefix = today().slice(0, 7)
  const monthTotal = activeExpenses.filter(expense => expense.expense_date.startsWith(monthPrefix)).reduce((sum, expense) => sum + expense.amount, 0)
  const filteredExpenses = expenses.filter(expense => {
    const matchesStatus = statusFilter === 'all' || expense.status === statusFilter
    const matchesSearch = !search || `${expense.description} ${categoryNameFor(expense.category_id)} ${expense.payment_method ?? ''}`.toLowerCase().includes(search.toLowerCase())
    const matchesFrom = !fromDate || expense.expense_date >= fromDate
    const matchesTo = !toDate || expense.expense_date <= toDate
    return matchesStatus && matchesSearch && matchesFrom && matchesTo
  })
  const filteredTotal = filteredExpenses.filter(expense => expense.status === 'active').reduce((sum, expense) => sum + expense.amount, 0)

  if (!canView) return <div className="notice error-notice">You do not have permission to view expenses.</div>

  return (
    <div className="management-page">
      <div className="management-heading">
        <div><span className="eyebrow">FINANCE & OPERATIONS</span><h1>Expense Management</h1><p className="muted">Record operating expenses and retain a clear financial history.</p></div>
        <button className="secondary-btn" onClick={loadExpenses} disabled={busy}><RefreshCw size={15} /> Refresh</button>
      </div>
      {error && <div className="notice error-notice">{error}</div>}
      {message && <div className="notice success-notice">{message}</div>}

      <div className="inventory-stat-grid">
        <article className="inventory-stat"><span>Expenses today</span><strong>{formatCurrency(todayTotal)}</strong></article>
        <article className="inventory-stat"><span>Expenses this month</span><strong>{formatCurrency(monthTotal)}</strong></article>
        <article className="inventory-stat"><span>Active expense records</span><strong>{activeExpenses.length}</strong></article>
      </div>

      {loading ? <div className="panel management-empty">Loading expenses…</div> : <>
        {canManage && <div className="management-grid inventory-forms-grid">
          <section className="panel management-panel">
            <div className="management-panel-heading"><div><h2>{editingId ? 'Edit expense' : 'Record expense'}</h2><p className="muted">Cancelled expenses cannot be edited.</p></div><CreditCard size={20} /></div>
            <form className="management-form" onSubmit={saveExpense}>
              <label>Description<input value={description} onChange={e => setDescription(e.target.value)} required maxLength={500} placeholder="e.g. Electricity bill" /></label>
              <label>Amount (₹)<input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required /></label>
              <label>Expense date<input type="date" value={expenseDate} onChange={e => setExpenseDate(e.target.value)} required /></label>
              <label>Category<select value={categoryId} onChange={e => setCategoryId(e.target.value)}><option value="">Uncategorised</option>{categories.filter(category => category.is_active).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
              <label>Payment method<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as 'cash' | 'upi' | 'card' | 'other')}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="other">Other</option></select></label>
              <label>Receipt file (optional)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setReceiptFile(e.target.files?.[0] ?? null)} /></label>
              <p className="muted">Private JPG, PNG, WebP or PDF receipt. Maximum file size: 10 MB.</p>
              {receiptFile && <p className="muted">Selected: {receiptFile.name}</p>}
              {receiptPath && <button className="secondary-btn" type="button" onClick={() => openExpenseReceipt(receiptPath)}><FileText size={14} /> View current receipt</button>}
              <div className="form-actions"><button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Update expense' : 'Save expense'}</button>{editingId && <button className="secondary-btn" type="button" onClick={resetExpenseForm}>Cancel edit</button>}</div>
            </form>
          </section>

          <section className="panel management-panel">
            <div className="management-panel-heading"><div><h2>{categoryEditingId ? 'Edit category' : 'Expense categories'}</h2><p className="muted">Categories are deactivated, not deleted, to preserve history.</p></div><FileText size={20} /></div>
            <form className="management-form" onSubmit={saveCategory}>
              <label>Category name<input value={categoryName} onChange={e => setCategoryName(e.target.value)} required placeholder="e.g. Electricity" /></label>
              <div className="form-actions"><button className="primary-btn" type="submit" disabled={busy}>{categoryEditingId ? 'Update category' : 'Add category'}</button>{categoryEditingId && <button className="secondary-btn" type="button" onClick={() => { setCategoryEditingId(null); setCategoryName('') }}>Cancel</button>}</div>
            </form>
            <div className="table-scroll"><table><thead><tr><th>CATEGORY</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
              {categories.map(category => <tr key={category.id}><td className="item-name">{category.name}</td><td><span className={`status ${category.is_active ? 'completed' : 'cancelled'}`}>{category.is_active ? 'Active' : 'Inactive'}</span></td><td><div className="row-actions">{category.is_active && <><button className="small-icon-btn" title="Edit category" onClick={() => { setCategoryEditingId(category.id); setCategoryName(category.name) }}><Pencil size={14} /></button><button className="small-icon-btn danger-icon" title="Deactivate category" disabled={busy} onClick={() => deactivateCategory(category)}><Power size={14} /></button></>}</div></td></tr>)}
              {categories.length === 0 && <tr><td colSpan={3} className="empty-table">No categories yet. Add your first category above.</td></tr>}
            </tbody></table></div>
          </section>
        </div>}

        <section className="panel management-panel management-wide">
          <div className="management-panel-heading"><div><h2 style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.3, letterSpacing: '-0.02em', margin: 0 }}>Expense History</h2><p className="muted" style={{ marginTop: 6 }}>Review recorded expenses and open their attached receipts. Cancelled entries remain visible and are excluded from totals.</p></div></div>
          <div className="management-form">
            <label>Search<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search description, category or payment method" /></label>
            <div className="purchase-line-row"><label>From date<input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} /></label><label>To date<input type="date" value={toDate} onChange={e => setToDate(e.target.value)} /></label><label>Status<select value={statusFilter} onChange={e => setStatusFilter(e.target.value as 'all' | 'active' | 'cancelled')}><option value="active">Active</option><option value="cancelled">Cancelled</option><option value="all">All</option></select></label></div>
            <div className="purchase-total-summary"><div><span>Matching records</span><strong>{filteredExpenses.length}</strong></div><div className="purchase-grand-total"><span>Active total in results</span><strong>{formatCurrency(filteredTotal)}</strong></div></div>
          </div>
          <div className="table-scroll"><table><thead><tr><th>DATE</th><th>DESCRIPTION</th><th>RECEIPT</th><th>CATEGORY</th><th>PAYMENT</th><th>AMOUNT</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
            {filteredExpenses.map(expense => <tr key={expense.id}>
              <td>{new Date(`${expense.expense_date}T00:00:00`).toLocaleDateString('en-IN')}</td>
              <td className="item-name">{expense.description}</td>
              <td>{expense.receipt_path ? <button className="secondary-btn" type="button" onClick={() => openExpenseReceipt(expense.receipt_path!)} style={{ whiteSpace: 'nowrap', padding: '7px 10px', fontSize: 12 }}><FileText size={14} /> View Receipt</button> : <span className="muted">—</span>}</td>
              <td>{categoryNameFor(expense.category_id)}</td>
              <td>{expense.payment_method ? expense.payment_method.toUpperCase() : '—'}</td>
              <td className="amount">{formatCurrency(expense.amount)}</td>
              <td><span className={`status ${expense.status === 'cancelled' ? 'cancelled' : 'completed'}`}>{expense.status}</span>{expense.cancellation_reason && <small style={{ display: 'block', marginTop: 5 }}>Reason: {expense.cancellation_reason}</small>}</td>
              <td><div className="row-actions">{canManage && expense.status === 'active' && <><button className="small-icon-btn" title="Edit expense" onClick={() => editExpense(expense)}><Pencil size={14} /></button><button className="small-icon-btn danger-icon" title="Cancel expense" disabled={busy} onClick={() => cancelExpense(expense)}><Ban size={14} /></button></>}</div></td>
            </tr>)}
            {filteredExpenses.length === 0 && <tr><td colSpan={8} className="empty-table">No expenses match the selected filters.</td></tr>}
          </tbody></table></div>
        </section>
      </>}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* FINANCIAL REPORTS                                                          */
/* -------------------------------------------------------------------------- */

type SalesTrend = {
  daily: { date: string; sales: number }[]
  monthly: { month: string; label: string; sales: number }[]
}

type ExpenseBreakdown = {
  category: string
  expense_count: number
  total: number
}

type ProfitTrendPoint = {
  date?: string
  month?: string
  label: string
  net_sales: number
  cogs: number
  expenses: number
  gross_profit: number
  operating_profit: number
}

type ProfitTrend = {
  daily: ProfitTrendPoint[]
  monthly: ProfitTrendPoint[]
}

type PurchaseAnalysis = {
  monthly: { month: string; label: string; purchase_count: number; total: number }[]
  suppliers: { supplier: string; purchase_count: number; total: number }[]
}

type FinancialReport = {
  sales: { bill_count: number; subtotal: number; discounts: number; tax: number; total: number }
  collections: { payment_count: number; total: number; cash: number; upi: number; other: number }
  purchases: { purchase_count: number; subtotal: number; tax: number; total: number; paid: number; unpaid: number }
  expenses: { expense_count: number; total: number }
  cogs: { movement_count: number; total: number }
  inventory: { item_count: number; quantity: number; value: number }
}

function FinancialReports({ profile }: { profile: Profile }) {
  const canView = hasPermission(profile, 'reports.view')
  const today = new Date()
  const localDate = (date: Date) => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const [startDate, setStartDate] = useState(localDate(monthStart))
  const [endDate, setEndDate] = useState(localDate(today))
  const [report, setReport] = useState<FinancialReport | null>(null)
  const [trends, setTrends] = useState<SalesTrend | null>(null)
  const [expenseBreakdown, setExpenseBreakdown] = useState<ExpenseBreakdown[]>([])
  const [profitTrends, setProfitTrends] = useState<ProfitTrend | null>(null)
  const [purchaseAnalysis, setPurchaseAnalysis] = useState<PurchaseAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [trendError, setTrendError] = useState('')
  const [expenseBreakdownError, setExpenseBreakdownError] = useState('')
  const [profitTrendError, setProfitTrendError] = useState('')
  const [purchaseAnalysisError, setPurchaseAnalysisError] = useState('')

  async function loadReport() {
    if (!supabase || !canView) return
    if (!startDate || !endDate || startDate > endDate) {
      setError('Choose a valid date range.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const [reportResponse, trendResponse, expenseBreakdownResponse, profitTrendResponse, purchaseAnalysisResponse] = await Promise.all([
        supabase.rpc('get_financial_report_summary', {
          p_restaurant_id: profile.restaurant_id,
          p_start_date: startDate,
          p_end_date: endDate,
        }),
        supabase.rpc('get_financial_sales_trends', {
          p_restaurant_id: profile.restaurant_id,
          p_start_date: startDate,
          p_end_date: endDate,
        }),
        supabase.rpc('get_financial_expense_breakdown', {
          p_restaurant_id: profile.restaurant_id,
          p_start_date: startDate,
          p_end_date: endDate,
        }),
        supabase.rpc('get_financial_profit_trends', {
          p_restaurant_id: profile.restaurant_id,
          p_start_date: startDate,
          p_end_date: endDate,
        }),
        supabase.rpc('get_financial_purchase_analysis', {
          p_restaurant_id: profile.restaurant_id,
          p_start_date: startDate,
          p_end_date: endDate,
        }),
      ])
      if (reportResponse.error) throw reportResponse.error
      setReport(reportResponse.data as FinancialReport)
      if (trendResponse.error) {
        setTrends(null)
        setTrendError(trendResponse.error.message || 'Unable to load sales trends.')
      } else {
        setTrends(trendResponse.data as SalesTrend)
        setTrendError('')
      }
      if (expenseBreakdownResponse.error) {
        setExpenseBreakdown([])
        setExpenseBreakdownError(expenseBreakdownResponse.error.message || 'Unable to load expense category analysis.')
      } else {
        setExpenseBreakdown((expenseBreakdownResponse.data ?? []) as ExpenseBreakdown[])
        setExpenseBreakdownError('')
      }
      if (profitTrendResponse.error) {
        setProfitTrends(null)
        setProfitTrendError(profitTrendResponse.error.message || 'Unable to load profit trends.')
      } else {
        setProfitTrends(profitTrendResponse.data as ProfitTrend)
        setProfitTrendError('')
      }
      if (purchaseAnalysisResponse.error) {
        setPurchaseAnalysis(null)
        setPurchaseAnalysisError(purchaseAnalysisResponse.error.message || 'Unable to load purchase analysis.')
      } else {
        setPurchaseAnalysis(purchaseAnalysisResponse.data as PurchaseAnalysis)
        setPurchaseAnalysisError('')
      }
    } catch (err) {
      setReport(null)
      setError(err instanceof Error ? err.message : 'Unable to load financial report.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (canView) loadReport() }, [profile.restaurant_id, canView])

  if (!canView) return <div className="notice error-notice">You do not have permission to view financial reports.</div>

  const cards = report ? [
    { title: 'Issued sales', value: report.sales.total, note: `${report.sales.bill_count} bills` },
    { title: 'Collections', value: report.collections.total, note: `${report.collections.payment_count} payments` },
    { title: 'Purchases', value: report.purchases.total, note: `${report.purchases.purchase_count} active purchases` },
    { title: 'Operating expenses', value: report.expenses.total, note: `${report.expenses.expense_count} active expenses` },
    { title: 'Cost of goods sold', value: report.cogs.total, note: `${report.cogs.movement_count} consumption movements` },
    { title: 'Inventory valuation', value: report.inventory.value, note: `${report.inventory.item_count} inventory items · current value` },
  ] : []
  const netSales = report ? report.sales.subtotal - report.sales.discounts : 0
  const grossProfit = report ? netSales - report.cogs.total : 0
  const operatingResult = report ? grossProfit - report.expenses.total : 0

  function exportReportCsv() {
    if (!report) return
    const rows: (string | number)[][] = [
      ['Chill & Spicy Cafe - Financial Report'],
      ['From', startDate, 'To', endDate],
      [],
      ['Metric', 'Value'],
      ['Issued sales', report.sales.total],
      ['Sales subtotal', report.sales.subtotal],
      ['Discounts', report.sales.discounts],
      ['Sales tax', report.sales.tax],
      ['Collections', report.collections.total],
      ['Cash collections', report.collections.cash],
      ['UPI collections', report.collections.upi],
      ['Other collections', report.collections.other],
      ['Purchases', report.purchases.total],
      ['Purchases paid', report.purchases.paid],
      ['Purchases unpaid', report.purchases.unpaid],
      ['Operating expenses', report.expenses.total],
      ['COGS', report.cogs.total],
      ['Net sales', netSales],
      ['Gross profit', grossProfit],
      ['Operating result', operatingResult],
      [],
      ['Monthly sales', 'Sales'],
      ...(trends?.monthly ?? []).map(x => [x.label, x.sales]),
      [],
      ['Expense category', 'Count', 'Total'],
      ...expenseBreakdown.map(x => [x.category, x.expense_count, x.total]),
      [],
      ['Supplier', 'Purchase count', 'Total'],
      ...(purchaseAnalysis?.suppliers ?? []).map(x => [x.supplier, x.purchase_count, x.total]),
    ]
    const csv = rows.map(row => row.map(value => {
      const cell = String(value ?? '')
      return `"${cell.replace(/" /g, '""')}"`
    }).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `chill-spicy-financial-report-${startDate}-to-${endDate}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="management-page">
      <div className="management-heading">
        <div>
          <span className="eyebrow">ADMINISTRATION</span>
          <h1>Financial Reports</h1>
          <p className="muted">Review sales, collections, purchases, expenses and inventory costs.</p>
        </div>
        <div className="form-actions">
          {report && <button className="secondary-btn" onClick={exportReportCsv}><FileText size={15} /> Export CSV</button>}
          <button className="secondary-btn" onClick={loadReport} disabled={loading}><RefreshCw size={15} /> Refresh</button>
        </div>
      </div>

      <section className="panel management-panel">
        <div className="management-panel-heading"><div><h2>Report period</h2><p className="muted">Sales, collections, purchases, expenses and COGS use this date range.</p></div><FileText size={20} /></div>
        <form className="management-form" onSubmit={e => { e.preventDefault(); loadReport() }}>
          <label>From date<input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required /></label>
          <label>To date<input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} min={startDate} required /></label>
          <div className="form-actions"><button className="primary-btn" type="submit" disabled={loading}>{loading ? 'Loading…' : 'Apply dates'}</button></div>
        </form>
      </section>

      {error && <div className="notice error-notice">{error}</div>}
      {loading && !report && <div className="notice">Loading financial report…</div>}
      {report && <>
        <div className="stat-grid">
          {cards.map(card => <article className="stat-card" key={card.title}>
            <div className="stat-top"><span>{card.title}</span><div className="stat-icon green"><CircleDollarSign size={19} /></div></div>
            <div className="stat-value">{formatCurrency(card.value)}</div>
            <div className="stat-foot">{card.note}</div>
          </article>)}
        </div>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Daily sales trend</h3><p className="muted">Issued bill totals by day. Scroll horizontally when the selected period is long.</p></div></div>
          {trendError && <div className="notice error-notice">{trendError}</div>}
          {trends && trends.daily.length > 0 ? (() => {
            const maxSales = Math.max(1, ...trends.daily.map(point => Number(point.sales) || 0))
            return <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, overflowX: 'auto', padding: '18px 4px 8px', minHeight: 220 }}>
              {trends.daily.map(point => {
                const amount = Number(point.sales) || 0
                const height = amount > 0 ? Math.max(5, (amount / maxSales) * 150) : 3
                const labelDate = new Date(`${String(point.date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                return <div key={point.date} title={`${labelDate}: ${formatCurrency(amount)}`} style={{ flex: '0 0 42px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: 190, gap: 7 }}>
                  <span style={{ fontSize: 10, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{amount > 0 ? formatCurrency(amount).replace('₹', '₹') : '—'}</span>
                  <div style={{ width: 25, height, borderRadius: '5px 5px 0 0', background: 'var(--primary, #26966f)' }} />
                  <span style={{ fontSize: 10, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{labelDate}</span>
                </div>
              })}
            </div>
          })() : <p className="muted">No daily sales data for this period.</p>}
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Monthly sales trend</h3><p className="muted">Monthly issued bill totals across the selected period.</p></div></div>
          {trends && trends.monthly.length > 0 ? (() => {
            const maxSales = Math.max(1, ...trends.monthly.map(point => Number(point.sales) || 0))
            return <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, overflowX: 'auto', padding: '18px 4px 8px', minHeight: 220 }}>
              {trends.monthly.map(point => {
                const amount = Number(point.sales) || 0
                const height = amount > 0 ? Math.max(5, (amount / maxSales) * 150) : 3
                return <div key={point.month} title={`${point.label}: ${formatCurrency(amount)}`} style={{ flex: '1 0 72px', maxWidth: 110, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: 190, gap: 7 }}>
                  <span style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{formatCurrency(amount)}</span>
                  <div style={{ width: 'min(48px, 75%)', height, borderRadius: '5px 5px 0 0', background: 'var(--primary, #26966f)' }} />
                  <span style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{point.label}</span>
                </div>
              })}
            </div>
          })() : <p className="muted">No monthly sales data for this period.</p>}
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Monthly profit trend</h3><p className="muted">Operating profit or loss by month: net sales minus recorded COGS and active operating expenses.</p></div></div>
          {profitTrendError && <div className="notice error-notice">{profitTrendError}</div>}
          {profitTrends && profitTrends.monthly.length > 0 ? (() => {
            const maxMagnitude = Math.max(1, ...profitTrends.monthly.map(point => Math.abs(Number(point.operating_profit) || 0)))
            return <div style={{ display: 'flex', alignItems: 'stretch', gap: 14, overflowX: 'auto', padding: '16px 4px 8px' }}>
              {profitTrends.monthly.map(point => {
                const profit = Number(point.operating_profit) || 0
                const magnitude = Math.abs(profit)
                const height = magnitude > 0 ? Math.max(5, magnitude / maxMagnitude * 125) : 3
                const positive = profit >= 0
                return <div key={point.month || point.label} title={`${point.label}
Net sales: ${formatCurrency(Number(point.net_sales) || 0)}
COGS: ${formatCurrency(Number(point.cogs) || 0)}
Expenses: ${formatCurrency(Number(point.expenses) || 0)}
Operating ${positive ? 'profit' : 'loss'}: ${formatCurrency(profit)}`} style={{ flex: '1 0 112px', maxWidth: 150, minWidth: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
                  <strong style={{ fontSize: 12, whiteSpace: 'nowrap', color: positive ? 'var(--primary, #26966f)' : '#dc2626' }}>{formatCurrency(profit)}</strong>
                  <div style={{ width: '100%', height: 132, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', borderBottom: '1px solid var(--border, #e5e7eb)' }}>
                    <div style={{ width: 42, height, borderRadius: '5px 5px 0 0', background: positive ? 'var(--primary, #26966f)' : '#dc2626' }} />
                  </div>
                  <span style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{point.label}</span>
                  <span style={{ fontSize: 10, color: 'var(--muted, #777)' }}>Gross {formatCurrency(Number(point.gross_profit) || 0)}</span>
                </div>
              })}
            </div>
          })() : <p className="muted">No profit trend data for this period.</p>}
          <p className="muted" style={{ marginTop: 8 }}>Purchases are not deducted here; inventory cost is recognised through COGS when stock is consumed. Monthly figures follow the selected report dates.</p>
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Sales breakdown</h3><p className="muted">Issued bills within the selected period.</p></div></div>
          <div className="access-summary">
            <p><strong>Subtotal:</strong> {formatCurrency(report.sales.subtotal)}</p>
            <p><strong>Discounts:</strong> {formatCurrency(report.sales.discounts)}</p>
            <p><strong>Tax:</strong> {formatCurrency(report.sales.tax)}</p>
            <p><strong>Issued bill total:</strong> {formatCurrency(report.sales.total)}</p>
          </div>
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Payment analysis</h3><p className="muted">Collection mix by payment method, based on payments marked paid in the selected period.</p></div></div>
          {(() => {
            const collectedTotal = Math.max(0, Number(report.collections.total) || 0)
            const paymentMethods = [
              { name: 'Cash', amount: Math.max(0, Number(report.collections.cash) || 0), color: 'var(--primary, #26966f)' },
              { name: 'UPI', amount: Math.max(0, Number(report.collections.upi) || 0), color: '#3b82f6' },
              { name: 'Other', amount: Math.max(0, Number(report.collections.other) || 0), color: '#9ca3af' },
            ]
            return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 16, paddingTop: 12 }}>
              {paymentMethods.map(method => {
                const share = collectedTotal > 0 ? (method.amount / collectedTotal) * 100 : 0
                return <div key={method.name} style={{ border: '1px solid var(--border, #e5e7eb)', borderRadius: 12, padding: 14, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{method.name}</strong>
                    <span style={{ fontSize: 13, color: 'var(--muted, #777)' }}>{share.toFixed(1)}%</span>
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 700, margin: '8px 0 12px' }}>{formatCurrency(method.amount)}</div>
                  <div style={{ height: 9, borderRadius: 99, background: 'var(--surface-muted, #e5e7eb)', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, share)}%`, height: '100%', borderRadius: 99, background: method.color, transition: 'width 180ms ease' }} />
                  </div>
                </div>
              })}
              <div style={{ border: '1px solid var(--border, #e5e7eb)', borderRadius: 12, padding: 14 }}>
                <span className="muted">Total collected</span>
                <div style={{ fontSize: 20, fontWeight: 700, margin: '8px 0' }}>{formatCurrency(collectedTotal)}</div>
                <span className="muted">{report.collections.payment_count} paid payments</span>
              </div>
            </div>
          })()}
          <p className="muted" style={{ marginTop: 12 }}>Percentages represent each method's share of collected value, not its share of payment count.</p>
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Expense category analysis</h3><p className="muted">Active expenses grouped by category for the selected period. Cancelled expenses are excluded.</p></div></div>
          {expenseBreakdownError && <div className="notice error-notice">{expenseBreakdownError}</div>}
          {(() => {
            const totalExpenses = expenseBreakdown.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
            const palette = ['var(--primary, #26966f)', '#3b82f6', '#d97706', '#8b5cf6', '#db2777', '#0891b2', '#64748b']
            return <>
              {expenseBreakdown.length > 0 ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, paddingTop: 12 }}>
                {expenseBreakdown.map((item, index) => {
                  const amount = Math.max(0, Number(item.total) || 0)
                  const share = totalExpenses > 0 ? amount / totalExpenses * 100 : 0
                  const color = palette[index % palette.length]
                  return <div key={`${item.category}-${index}`} style={{ border: '1px solid var(--border, #e5e7eb)', borderRadius: 12, padding: 14, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ overflowWrap: 'anywhere' }}>{item.category || 'Uncategorized'}</strong>
                      <span style={{ fontSize: 13, color: 'var(--muted, #777)', whiteSpace: 'nowrap' }}>{share.toFixed(1)}%</span>
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 700, margin: '8px 0 4px' }}>{formatCurrency(amount)}</div>
                    <span className="muted">{Number(item.expense_count) || 0} expenses</span>
                    <div style={{ height: 8, borderRadius: 99, background: 'var(--surface-muted, #e5e7eb)', overflow: 'hidden', marginTop: 12 }}>
                      <div style={{ width: `${Math.min(100, share)}%`, height: '100%', borderRadius: 99, background: color }} />
                    </div>
                  </div>
                })}
              </div> : <p className="muted" style={{ paddingTop: 8 }}>No active expenses recorded for this period.</p>}
              <div className="access-summary" style={{ marginTop: 14 }}>
                <p><strong>Total active expenses:</strong> {formatCurrency(totalExpenses)}</p>
                <p><strong>Expense records:</strong> {expenseBreakdown.reduce((sum, item) => sum + (Number(item.expense_count) || 0), 0)}</p>
              </div>
            </>
          })()}
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Purchase analysis</h3><p className="muted">Active purchases by month and supplier for the selected report period. Purchases remain separate from operating expenses and COGS.</p></div></div>
          {purchaseAnalysisError && <div className="notice error-notice">{purchaseAnalysisError}</div>}
          <div className="access-summary">
            <p><strong>Purchase records:</strong> {report.purchases.purchase_count}</p>
            <p><strong>Purchase subtotal:</strong> {formatCurrency(report.purchases.subtotal)}</p>
            <p><strong>Purchase tax:</strong> {formatCurrency(report.purchases.tax)}</p>
            <p><strong>Total purchases:</strong> {formatCurrency(report.purchases.total)}</p>
            <p><strong>Purchases paid:</strong> {formatCurrency(report.purchases.paid)}</p>
            <p><strong>Purchases unpaid:</strong> {formatCurrency(report.purchases.unpaid)}</p>
            <p><strong>Operating expenses (separate):</strong> {formatCurrency(report.expenses.total)}</p>
          </div>
          {purchaseAnalysis && <>
            <h4 style={{ marginTop: 20 }}>Monthly purchase trend</h4>
            {purchaseAnalysis.monthly.length > 0 ? (() => {
              const maxPurchase = Math.max(1, ...purchaseAnalysis.monthly.map(point => Number(point.total) || 0))
              return <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, overflowX: 'auto', padding: '16px 4px 8px', minHeight: 190 }}>
                {purchaseAnalysis.monthly.map(point => {
                  const amount = Number(point.total) || 0
                  const height = amount > 0 ? Math.max(5, amount / maxPurchase * 120) : 3
                  return <div key={point.month} title={`${point.label}: ${formatCurrency(amount)} · ${point.purchase_count} purchases`} style={{ flex: '1 0 90px', maxWidth: 125, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: 170, gap: 7 }}>
                    <span style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{formatCurrency(amount)}</span>
                    <div style={{ width: 38, height, borderRadius: '5px 5px 0 0', background: 'var(--primary, #26966f)' }} />
                    <span style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--muted, #777)' }}>{point.label}</span>
                  </div>
                })}
              </div>
            })() : <p className="muted">No active purchases for this period.</p>}
            <h4 style={{ marginTop: 18 }}>Supplier-wise spending</h4>
            {purchaseAnalysis.suppliers.length > 0 ? <div className="table-scroll"><table><thead><tr><th>SUPPLIER</th><th>PURCHASES</th><th>TOTAL SPEND</th><th>SHARE</th></tr></thead><tbody>
              {purchaseAnalysis.suppliers.map((supplier, index) => {
                const total = Number(supplier.total) || 0
                const share = report.purchases.total > 0 ? total / report.purchases.total * 100 : 0
                return <tr key={`${supplier.supplier}-${index}`}><td className="item-name">{supplier.supplier}</td><td>{supplier.purchase_count}</td><td className="amount">{formatCurrency(total)}</td><td>{share.toFixed(1)}%</td></tr>
              })}
            </tbody></table></div> : <p className="muted">No supplier purchase data for this period.</p>}
          </>}
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Cost and inventory</h3><p className="muted">COGS is based on recorded sale consumption. Inventory value is current, not historical.</p></div></div>
          <div className="access-summary">
            <p><strong>Cost of goods sold:</strong> {formatCurrency(report.cogs.total)}</p>
            <p><strong>Current inventory quantity:</strong> {report.inventory.quantity.toLocaleString('en-IN')}</p>
            <p><strong>Current inventory valuation:</strong> {formatCurrency(report.inventory.value)}</p>
          </div>
        </section>

        <section className="panel orders-panel">
          <div className="panel-heading"><div><h3>Profit &amp; Loss</h3><p className="muted">Operating result for the selected report period.</p></div></div>
          <div className="access-summary">
            <p><strong>Net sales (excluding tax):</strong> {formatCurrency(netSales)}</p>
            <p><strong>Less: Cost of goods sold:</strong> {formatCurrency(report.cogs.total)}</p>
            <p><strong>Gross profit:</strong> {formatCurrency(grossProfit)}</p>
            <p><strong>Less: Operating expenses:</strong> {formatCurrency(report.expenses.total)}</p>
            <p><strong>Operating {operatingResult >= 0 ? 'profit' : 'loss'}:</strong> <span className="amount">{formatCurrency(operatingResult)}</span></p>
          </div>
          <p className="muted">Net sales are calculated as subtotal minus discounts; tax is excluded. This summary uses recorded sale consumption for COGS and active expenses. It excludes other income and non-operating items.</p>
        </section>
        <p className="muted">Inventory valuation reflects current stock regardless of the selected report dates. Purchases are not treated as COGS.</p>
      </>}
    </div>
  )
}


/* -------------------------------------------------------------------------- */
/* STAFF, ACCESS AND AUDIT LOGS                                               */
/* -------------------------------------------------------------------------- */

type StaffMember = {
  membership_id: string
  user_id: string
  full_name: string
  phone: string | null
  email: string | null
  role_key: 'admin' | 'user'
  role_name: string
  status: 'pending' | 'approved' | 'rejected' | 'suspended'
  created_at: string
  approved_at: string | null
}

type AuditEntry = {
  id: string
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  created_at: string
  actor_name: string
}

function StaffAccess({ profile }: { profile: Profile }) {
  const canManage = hasPermission(profile, 'users.manage')
  const canAudit = hasPermission(profile, 'audit.view')
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    if (!supabase || !canManage) { setLoading(false); return }
    setLoading(true)
    setError('')
    try {
      const [staffResult, auditResult] = await Promise.all([
        supabase.rpc('admin_list_restaurant_staff', { p_restaurant_id: profile.restaurant_id }),
        canAudit
          ? supabase.rpc('admin_get_restaurant_audit_logs', { p_restaurant_id: profile.restaurant_id, p_limit: 100 })
          : Promise.resolve({ data: [], error: null }),
      ])
      if (staffResult.error) throw staffResult.error
      if (auditResult.error) throw auditResult.error
      setStaff((staffResult.data ?? []) as StaffMember[])
      setAudit((auditResult.data ?? []) as AuditEntry[])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff and access details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [profile.restaurant_id, canManage, canAudit])

  async function updateMember(member: StaffMember, roleKey: string, status: string) {
    if (!supabase || !canManage) return
    setBusyId(member.membership_id)
    setError('')
    setMessage('')
    try {
      const { error: updateError } = await supabase.rpc('admin_update_restaurant_membership', {
        p_restaurant_id: profile.restaurant_id,
        p_membership_id: member.membership_id,
        p_role_key: roleKey,
        p_status: status,
      })
      if (updateError) throw updateError
      setMessage(`Access updated for ${member.full_name}.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update membership.')
    } finally {
      setBusyId('')
    }
  }

  if (!canManage) return <div className="notice error-notice">You do not have permission to manage staff.</div>

  const counts = {
    pending: staff.filter(x => x.status === 'pending').length,
    approved: staff.filter(x => x.status === 'approved').length,
    suspended: staff.filter(x => x.status === 'suspended').length,
  }

  return <div className="management-page">
    <div className="management-heading">
      <div><span className="eyebrow">ADMINISTRATION</span><h1>Staff &amp; Access</h1><p className="muted">Approve employee registrations and manage workspace roles.</p></div>
      <button className="secondary-btn" onClick={load} disabled={loading}><RefreshCw size={15} /> Refresh</button>
    </div>
    {error && <div className="notice error-notice">{error}</div>}
    {message && <div className="notice success-notice">{message}</div>}
    <div className="inventory-stat-grid">
      <article className="inventory-stat"><span>Approved members</span><strong>{counts.approved}</strong></article>
      <article className="inventory-stat"><span>Pending approval</span><strong>{counts.pending}</strong></article>
      <article className="inventory-stat"><span>Suspended members</span><strong>{counts.suspended}</strong></article>
    </div>
    <section className="panel management-panel management-wide">
      <div className="management-panel-heading"><div><h2>Restaurant members</h2><p className="muted">New registrations appear here after signing up. Approve them before they can access the workspace.</p></div><Users size={20} /></div>
      {loading ? <p className="muted">Loading members…</p> : <div className="table-scroll" style={{ overflowX: 'auto' }}><table style={{ minWidth: 900, width: '100%', tableLayout: 'auto' }}>
        <thead><tr><th style={{ minWidth: 150 }}>EMPLOYEE</th><th style={{ minWidth: 220 }}>EMAIL ADDRESS</th><th style={{ minWidth: 125 }}>PHONE</th><th style={{ minWidth: 145 }}>ROLE</th><th style={{ minWidth: 110 }}>STATUS</th><th style={{ minWidth: 115 }}>JOINED</th><th style={{ minWidth: 105 }}>ACTIONS</th></tr></thead>
        <tbody>{staff.map(member => <tr key={member.membership_id}>
          <td style={{ fontWeight: 600, whiteSpace: 'normal' }}>{member.full_name || 'Unnamed employee'}</td>
          <td style={{ whiteSpace: 'normal', overflowWrap: 'anywhere', color: 'var(--muted, #64748b)', fontSize: 13 }}>{member.email || '—'}</td>
          <td style={{ whiteSpace: 'nowrap' }}>{member.phone || '—'}</td>
          <td><select style={{ minWidth: 125, maxWidth: '100%' }} aria-label={`Role for ${member.full_name}`} value={member.role_key} disabled={busyId === member.membership_id || member.user_id === profile.user_id} onChange={e => updateMember(member, e.target.value, member.status)}><option value="user">Employee</option><option value="admin">Administrator</option></select></td>
          <td><span className={`status ${member.status === 'approved' ? 'completed' : member.status === 'suspended' || member.status === 'rejected' ? 'cancelled' : 'open'}`}>{member.status}</span></td>
          <td style={{ whiteSpace: 'nowrap' }}>{new Date(member.created_at).toLocaleDateString('en-IN')}</td>
          <td><div className="row-actions" style={{ flexWrap: 'nowrap', gap: 6 }}>
            {member.status !== 'approved' && <button className="small-icon-btn" title="Approve" aria-label={`Approve ${member.full_name}`} disabled={busyId === member.membership_id} onClick={() => updateMember(member, member.role_key, 'approved')}><CheckCircle2 size={14} /></button>}
            {member.status === 'pending' && <button className="small-icon-btn danger-icon" title="Reject" aria-label={`Reject ${member.full_name}`} disabled={busyId === member.membership_id} onClick={() => updateMember(member, member.role_key, 'rejected')}><Ban size={14} /></button>}
            {member.status === 'approved' && member.user_id !== profile.user_id && <button className="small-icon-btn danger-icon" title="Suspend" aria-label={`Suspend ${member.full_name}`} disabled={busyId === member.membership_id} onClick={() => updateMember(member, member.role_key, 'suspended')}><Power size={14} /></button>}
            {member.status === 'suspended' && <button className="small-icon-btn" title="Reactivate" aria-label={`Reactivate ${member.full_name}`} disabled={busyId === member.membership_id} onClick={() => updateMember(member, member.role_key, 'approved')}><RefreshCw size={14} /></button>}
          </div></td>
        </tr>)}
        {staff.length === 0 && <tr><td colSpan={7} className="empty-table">No employee registrations found yet.</td></tr>}</tbody>
      </table></div>}
      <p className="muted">Role changes apply to the complete role permission set. Only approved memberships can sign in. An administrator cannot suspend or demote their own account.</p>
    </section>
    {canAudit && <section className="panel management-panel management-wide">
      <div className="management-panel-heading"><div><h2>Recent audit activity</h2><p className="muted">Administrative access changes and restaurant setting updates.</p></div><FileText size={20} /></div>
      <div className="table-scroll"><table><thead><tr><th>DATE</th><th>ACTOR</th><th>ACTION</th><th>DETAILS</th></tr></thead><tbody>
        {audit.map(entry => <tr key={entry.id}><td>{new Date(entry.created_at).toLocaleString('en-IN')}</td><td>{entry.actor_name}</td><td>{entry.action.replace(/_/g, ' ')}</td><td style={{ maxWidth: 420, whiteSpace: 'normal', overflowWrap: 'anywhere' }}><small>{JSON.stringify(entry.details)}</small></td></tr>)}
        {audit.length === 0 && <tr><td colSpan={4} className="empty-table">No audit activity recorded yet.</td></tr>}
      </tbody></table></div>
    </section>}
  </div>
}

/* -------------------------------------------------------------------------- */
/* RESTAURANT SETTINGS                                                        */
/* -------------------------------------------------------------------------- */

type RestaurantSettingsRecord = {
  name: string
  phone: string | null
  email: string | null
  address: string | null
  gstin: string | null
  gst_registration_status: string
  currency_code: string
  timezone: string
}

function RestaurantSettings({ profile }: { profile: Profile }) {
  const canManage = hasPermission(profile, 'settings.manage')
  const [form, setForm] = useState<RestaurantSettingsRecord>({
    name: '', phone: '', email: '', address: '', gstin: '',
    gst_registration_status: 'not_registered', currency_code: 'INR',
    timezone: 'Asia/Kolkata',
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase) return
      setLoading(true)
      const { data, error: loadError } = await supabase.from('restaurants')
        .select('name, phone, email, address, gstin, gst_registration_status, currency_code, timezone')
        .eq('id', profile.restaurant_id).single()
      if (!alive) return
      if (loadError) setError(loadError.message)
      else setForm(data as RestaurantSettingsRecord)
      setLoading(false)
    }
    load()
    return () => { alive = false }
  }, [profile.restaurant_id])

  function change<K extends keyof RestaurantSettingsRecord>(key: K, value: RestaurantSettingsRecord[K]) {
    setForm(current => ({ ...current, [key]: value }))
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !canManage) return
    setBusy(true); setError(''); setMessage('')
    try {
      const { data, error: saveError } = await supabase.rpc('admin_update_restaurant_settings', {
        p_restaurant_id: profile.restaurant_id,
        p_name: form.name,
        p_phone: form.phone || '',
        p_email: form.email || '',
        p_address: form.address || '',
        p_gstin: form.gstin || '',
        p_gst_registration_status: form.gst_registration_status,
        p_currency_code: form.currency_code,
        p_timezone: form.timezone,
      })
      if (saveError) throw saveError
      if (data) setForm(data as RestaurantSettingsRecord)
      setMessage('Restaurant settings saved successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.')
    } finally { setBusy(false) }
  }

  if (!canManage) return <div className="notice error-notice">You do not have permission to manage restaurant settings.</div>

  return <div className="management-page">
    <div className="management-heading"><div><span className="eyebrow">WORKSPACE CONFIGURATION</span><h1>Restaurant Settings</h1><p className="muted">Maintain your cafe contact, tax and regional details.</p></div></div>
    {error && <div className="notice error-notice">{error}</div>}
    {message && <div className="notice success-notice">{message}</div>}
    <section className="panel management-panel">
      <div className="management-panel-heading"><div><h2>Business information</h2><p className="muted">These details can be used in future receipts and reports.</p></div><Settings size={20} /></div>
      {loading ? <p className="muted">Loading settings…</p> : <form className="management-form" onSubmit={save}>
        <label>Restaurant name<input value={form.name} onChange={e => change('name', e.target.value)} required maxLength={150} /></label>
        <label>Phone<input value={form.phone || ''} onChange={e => change('phone', e.target.value)} /></label>
        <label>Email<input type="email" value={form.email || ''} onChange={e => change('email', e.target.value)} /></label>
        <label>Address<textarea value={form.address || ''} onChange={e => change('address', e.target.value)} rows={3} /></label>
        <label>GSTIN<input value={form.gstin || ''} onChange={e => change('gstin', e.target.value.toUpperCase())} maxLength={15} /></label>
        <label>GST registration status<input value={form.gst_registration_status} onChange={e => change('gst_registration_status', e.target.value)} maxLength={40} placeholder="e.g. not_registered" /></label>
        <label>Currency code<input value={form.currency_code} onChange={e => change('currency_code', e.target.value.toUpperCase())} required maxLength={3} minLength={3} /></label>
        <label>Timezone<input value={form.timezone} onChange={e => change('timezone', e.target.value)} required placeholder="Asia/Kolkata" /></label>
        <div className="form-actions"><button className="primary-btn" type="submit" disabled={busy || loading}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </form>}
    </section>
  </div>
}

/* -------------------------------------------------------------------------- */
/* DASHBOARD                                                                  */
/* -------------------------------------------------------------------------- */

function Dashboard({
  profile,
  onSignOut,
}: {
  profile: Profile
  onSignOut: () => void
}) {
  const [active, setActive] = useState('Overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sales, setSales] = useState(0)
  const [orders, setOrders] = useState(0)
  const [expenses, setExpenses] = useState(0)
  const [operatingProfit, setOperatingProfit] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')

  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  useEffect(() => {
    if (!supabase) return

    let cancelled = false

    async function loadDashboard() {
      setLoading(true)
      setDashboardError('')

      const now = new Date()
      const start = new Date(now)
      start.setHours(0, 0, 0, 0)
      const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

      try {
        const [billsResult, ordersResult, expensesResult] = await Promise.all([
          supabase!.from('bills')
            .select('grand_total')
            .eq('restaurant_id', profile.restaurant_id)
            .eq('status', 'issued')
            .gte('issued_at', start.toISOString())
            .lte('issued_at', now.toISOString()),

          supabase!.from('orders')
            .select('id')
            .eq('restaurant_id', profile.restaurant_id)
            .neq('status', 'cancelled')
            .gte('created_at', start.toISOString())
            .lte('created_at', now.toISOString()),

          hasPermission(profile, 'expenses.view')
            ? supabase!.from('expenses')
                .select('amount')
                .eq('restaurant_id', profile.restaurant_id)
                .eq('status', 'active')
                .gte('expense_date', localToday)
                .lte('expense_date', localToday)
            : Promise.resolve({ data: [], error: null }),
        ])

        if (billsResult.error) throw billsResult.error
        if (ordersResult.error) throw ordersResult.error
        if (expensesResult.error) throw expensesResult.error

        const profitResult = await supabase!.rpc('get_dashboard_profit', {
          p_restaurant_id: profile.restaurant_id,
          p_date: localToday,
        })
        if (profitResult.error) throw profitResult.error

        if (!cancelled) {
          setSales((billsResult.data ?? []).reduce(
            (sum, row) => sum + Number(row.grand_total || 0), 0
          ))
          setOrders((ordersResult.data ?? []).length)
          setExpenses((expensesResult.data ?? []).reduce(
            (sum, row) => sum + Number(row.amount || 0), 0
          ))
          setOperatingProfit(Number((profitResult.data as any)?.operating_profit ?? 0))
        }
      } catch (err) {
        if (!cancelled) {
          setDashboardError(
            err instanceof Error ? err.message : 'Unable to load dashboard.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadDashboard()
    return () => { cancelled = true }
  }, [profile.restaurant_id, active])

  const isAdmin = profile.role_key === 'admin'

  const visibleNav = navItems.filter(item => {
    if (item.label === 'Orders') {
      return hasPermission(profile, 'orders.view')
    }
    if (item.label === 'Tables') return hasPermission(profile, 'tables.manage') ||
      hasPermission(profile, 'orders.view')
    if (item.label === 'Inventory') return hasPermission(profile, 'inventory.view')
    if (item.label === 'Purchases') return hasPermission(profile, 'purchases.manage')
    if (item.label === 'Expenses') return hasPermission(profile, 'expenses.view') || hasPermission(profile, 'expenses.manage')
    if (item.label === 'Menu Management') return hasPermission(profile, 'menu.manage')
    if (item.label === 'Staff & Access') return hasPermission(profile, 'users.manage')
    if (item.label === 'Reports') return hasPermission(profile, 'reports.view')
    if (item.label === 'Settings') return hasPermission(profile, 'settings.manage')
    return true
  })

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="side-brand">
          <div className="brand-mark"><ChefHat size={22} /></div>
          <div>
            <strong>Chill <em>&</em> Spicy</strong>
            <small>CAFE MANAGEMENT</small>
          </div>
          <button className="mobile-close" onClick={() => setSidebarOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {visibleNav.map(item => (
            <button
              key={item.label}
              className={`nav-link ${active === item.label ? 'selected' : ''}`}
              onClick={() => {
                setActive(item.label)
                setSidebarOpen(false)
              }}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><ChefHat size={18} /></div>
            <strong>Need a hand?</strong>
            <p>Reach out to your workspace administrator.</p>
          </div>

          <div className="user-mini">
            <div className="avatar">
              {profile.full_name.slice(0, 1).toUpperCase()}
            </div>
            <div className="user-meta">
              <strong>{profile.full_name}</strong>
              <small>{profile.role_name}</small>
            </div>
            <button title="Sign out" onClick={onSignOut}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="top-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu />
            </button>
            <div>
              <div className="breadcrumb">
                Workspace <span>/</span> <b>{active}</b>
              </div>
              <div className="date-line"><Clock3 size={13} /> {todayLabel}</div>
            </div>
          </div>
          <div className="top-actions">
            <div className="avatar top-avatar">
              {profile.full_name.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="content-wrap">
          {active === 'POS & Billing' ? (
            <PosScreen
              profile={profile}
              onBack={() => setActive('Overview')}
            />
          ) : active === 'Orders' ? (
            <OrdersManagement profile={profile} />
          )  : active === 'Menu Management' ? (
            <MenuManagement profile={profile} />
          ) : active === 'Tables' ? (
            <TableManagement profile={profile} />
          ) : active === 'Inventory' ? (
            <InventoryManagement profile={profile} />
          ) : active === 'Purchases' ? (
            <PurchaseManagement profile={profile} />
          ) : active === 'Expenses' ? (
            <ExpenseManagement profile={profile} />
          ) : active === 'Reports' ? (
            <FinancialReports profile={profile} />
          ) : active === 'Staff & Access' ? (
            <StaffAccess profile={profile} />
          ) : active === 'Settings' ? (
            <RestaurantSettings profile={profile} />
          ) : active === 'Overview' ? (
            <>
              <div className="welcome-row">
                <div>
                  <span className="eyebrow">BUSINESS OVERVIEW</span>
                  <h1>Good afternoon</h1>
                  <p className="muted">
                    Welcome back, {profile.full_name}.
                  </p>
                </div>
                <div className="welcome-actions">
                  <button
                    className="primary-btn"
                    onClick={() => setActive('POS & Billing')}
                  >
                    <Plus size={17} /> New order
                  </button>
                </div>
              </div>

              {dashboardError && (
                <div className="notice error-notice">{dashboardError}</div>
              )}

              <div className="stat-grid">
                {[
                  {
                    title: 'Total sales today',
                    value: formatCurrency(sales),
                    icon: CircleDollarSign,
                    tone: 'green',
                    note: 'From issued bills',
                  },
                  {
                    title: 'Total orders today',
                    value: String(orders),
                    icon: ShoppingBag,
                    tone: 'blue',
                    note: 'Excluding cancelled orders',
                  },
                  {
                    title: 'Expenses today',
                    value: formatCurrency(expenses),
                    icon: CreditCard,
                    tone: 'orange',
                    note: 'Recorded expenses',
                  },
                  {
                    title: 'Estimated profit',
                    value: operatingProfit === null ? '—' : formatCurrency(operatingProfit),
                    icon: TrendingUp,
                    tone: 'purple',
                    note: 'Net sales less recorded COGS and expenses',
                  },
                ].filter(stat => stat.title !== 'Expenses today' || hasPermission(profile, 'expenses.view')).map(stat => (
                  <article className="stat-card" key={stat.title}>
                    <div className="stat-top">
                      <span>{stat.title}</span>
                      <div className={`stat-icon ${stat.tone}`}>
                        <stat.icon size={19} />
                      </div>
                    </div>
                    <div className="stat-value">
                      {loading ? 'Loading…' : stat.value}
                    </div>
                    <div className="stat-foot">{stat.note}</div>
                  </article>
                ))}
              </div>

              <section className="panel orders-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Workspace access</h3>
                    <p className="muted">Your current role and permissions.</p>
                  </div>
                </div>
                <div className="access-summary">
                  <p><strong>Role:</strong> {profile.role_name}</p>
                  <p><strong>Account type:</strong> {isAdmin ? 'Administrator' : 'Employee / User'}</p>
                  <p><strong>Menu management:</strong> {hasPermission(profile, 'menu.manage') ? 'Enabled' : 'Not enabled'}</p>
                  <p><strong>Menu deactivation:</strong> {hasPermission(profile, 'menu.deactivate') ? 'Enabled' : 'Admin only'}</p>
                  <p><strong>Table management:</strong> {hasPermission(profile, 'tables.manage') ? 'Enabled' : 'Admin only'}</p>
                </div>
              </section>
            </>
          ) : (
            <>
              <div className="welcome-row">
                <div>
                  <span className="eyebrow">WORKSPACE MODULE</span>
                  <h1>{active}</h1>
                  <p className="muted">This module is planned for a later development phase.</p>
                </div>
              </div>
              <div className="preview-banner">
                <strong>{active} module</strong>
                <span>This module has not been implemented yet.</span>
              </div>
            </>
          )}

          <footer className="page-footer">
            <span>© 2026 Chill & Spicy Cafe · RMS</span>
            <span><i className="online-dot" /> Connected to Supabase</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* MAIN APPLICATION                                                           */
/* -------------------------------------------------------------------------- */

export default function App() {
  const [session, setSession] = useState<boolean | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

  useEffect(() => {
    if (!supabase) {
      setSession(false)
      return
    }

    let mounted = true

    async function restoreSession() {
      const { data, error } = await supabase!.auth.getSession()
      if (error) throw error

      if (!data.session) {
        if (mounted) setSession(false)
        return
      }

      try {
        const restoredProfile = await loadUserProfile(data.session.user.id)

        if (mounted) {
          setProfile(restoredProfile)
          setSession(true)
        }
      } catch (err) {
        console.error('Session profile error:', err)
        await supabase!.auth.signOut()
        if (mounted) setSession(false)
      }
    }

    restoreSession().catch(error => {
      console.error('Session restoration error:', error)
      if (mounted) setSession(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT' && mounted) {
        setProfile(null)
        setSession(false)
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    setProfile(null)
    setSession(false)
  }

  if (session === null) {
    return <div className="loading-screen">Loading workspace…</div>
  }

  if (!session || !profile) {
    return (
      <AuthScreen
        onAuthenticated={nextProfile => {
          setProfile(nextProfile)
          setSession(true)
        }}
      />
    )
  }

  return <Dashboard profile={profile} onSignOut={signOut} />
}
