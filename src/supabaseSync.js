import { supabase, isSupabaseConfigured } from './supabaseClient';

/**
 * Couche de synchronisation entre l'état de l'application (camelCase)
 * et les tables Supabase (snake_case).
 *
 * L'application reste utilisable sans Supabase : dans ce cas, App.jsx
 * continue d'utiliser le localStorage.
 */
export const supabaseEnabled = Boolean(isSupabaseConfigured && supabase);

const DEFAULT_ADMIN_PIN = '1234';

// ---------------------------------------------------------------------------
// Mappers Supabase -> application
// ---------------------------------------------------------------------------

const fromWorker = (row) => ({
  id: row.id,
  name: row.name,
  pin: row.pin,
  active: Boolean(row.active)
});

const fromService = (row) => ({
  id: row.id,
  name: row.name,
  price: Number(row.price),
  productCost: Number(row.product_cost),
  loyaltyEnabled: Boolean(row.loyalty_enabled),
  requiredVisits: Number(row.required_visits),
  rewardType: row.reward_type,
  rewardValue: Number(row.reward_value)
});

const fromClient = (row) => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  loyaltyCounts: row.loyalty_counts || {},
  createdAt: row.created_at
});

const fromSale = (row) => ({
  id: row.id,
  date: row.date,
  clientId: row.client_id,
  clientName: row.client_name,
  clientPhone: row.client_phone,
  operatorName: row.operator_name,
  items: Array.isArray(row.items) ? row.items : [],
  totalPaid: Number(row.total_paid),
  totalCost: Number(row.total_cost),
  grossProfit: Number(row.gross_profit)
});

// ---------------------------------------------------------------------------
// Mappers application -> Supabase
// ---------------------------------------------------------------------------

const toWorker = (worker) => ({
  id: worker.id,
  name: worker.name,
  pin: worker.pin,
  active: Boolean(worker.active)
});

const toService = (service) => ({
  id: service.id,
  name: service.name,
  price: Number(service.price) || 0,
  product_cost: Number(service.productCost) || 0,
  loyalty_enabled: Boolean(service.loyaltyEnabled),
  required_visits: Number(service.requiredVisits) || 1,
  reward_type: service.rewardType === 'free' ? 'free' : 'percentage',
  reward_value: Number(service.rewardValue) || 0
});

const toClient = (client) => ({
  id: client.id,
  name: client.name,
  phone: client.phone,
  loyalty_counts: client.loyaltyCounts || {},
  created_at: client.createdAt || new Date().toISOString()
});

const toSale = (sale) => ({
  id: sale.id,
  date: sale.date,
  client_id: sale.clientId || null,
  client_name: sale.clientName || null,
  client_phone: sale.clientPhone || null,
  operator_name: sale.operatorName || null,
  items: sale.items || [],
  total_paid: Number(sale.totalPaid) || 0,
  total_cost: Number(sale.totalCost) || 0,
  gross_profit: Number(sale.grossProfit) || 0
});

const idsOf = (rows) => rows.map((row) => row.id);

/**
 * Charge toutes les données depuis Supabase.
 * Retourne { data, ids, error }.
 */
export async function loadAppData() {
  if (!supabaseEnabled) {
    return { data: null, ids: null, error: null };
  }

  const [settings, workers, services, clients, sales] = await Promise.all([
    supabase.from('settings').select('*').eq('id', 'app').maybeSingle(),
    supabase.from('workers').select('*').order('created_at', { ascending: true }),
    supabase.from('services').select('*').order('created_at', { ascending: true }),
    supabase.from('clients').select('*').order('created_at', { ascending: true }),
    supabase.from('sales').select('*').order('date', { ascending: false })
  ]);

  const firstError = [settings, workers, services, clients, sales].find(
    (result) => result.error
  )?.error;

  if (firstError) {
    return { data: null, ids: null, error: firstError };
  }

  const workerRows = workers.data || [];
  const serviceRows = services.data || [];
  const clientRows = clients.data || [];
  const saleRows = sales.data || [];

  return {
    data: {
      adminPin: settings.data?.admin_pin || DEFAULT_ADMIN_PIN,
      workers: workerRows.map(fromWorker),
      services: serviceRows.map(fromService),
      clients: clientRows.map(fromClient),
      sales: saleRows.map(fromSale)
    },
    ids: {
      workers: idsOf(workerRows),
      services: idsOf(serviceRows),
      clients: idsOf(clientRows),
      sales: idsOf(saleRows)
    },
    error: null
  };
}

/**
 * Enregistre l'état complet dans Supabase (upsert + suppression des lignes
 * qui ne sont plus présentes). Retourne { ids, error }.
 *
 * `lastIds` correspond aux identifiants connus lors de la dernière
 * synchronisation réussie ; il permet de supprimer les lignes retirées.
 */
export async function saveAppData(data, lastIds = {}, previousData = null) {
  if (!supabaseEnabled) {
    return { ids: lastIds, error: null };
  }

  const nextIds = {
    workers: idsOf(data.workers || []),
    services: idsOf(data.services || []),
    clients: idsOf(data.clients || []),
    sales: idsOf(data.sales || [])
  };

  // Ne renvoie que les lignes nouvelles ou modifiées depuis la dernière
  // sauvegarde réussie : évite de réécrire toutes les ventes à chaque clic.
  const changedRows = (key, mapper) => {
    const previous = previousData?.[key] || [];
    const previousById = new Map(
      previous.map((row) => [row.id, JSON.stringify(row)])
    );
    return (data[key] || [])
      .filter((row) => previousById.get(row.id) !== JSON.stringify(row))
      .map(mapper);
  };

  // Les tables parentes doivent être écrites AVANT les ventes :
  // sales.client_id possède une clé étrangère vers clients.id.
  const parentUpserts = [
    supabase.from('settings').upsert({
      id: 'app',
      admin_pin: data.adminPin,
      updated_at: new Date().toISOString()
    })
  ];

  const changedWorkers = changedRows('workers', toWorker);
  if (changedWorkers.length) {
    parentUpserts.push(supabase.from('workers').upsert(changedWorkers));
  }

  const changedServices = changedRows('services', toService);
  if (changedServices.length) {
    parentUpserts.push(supabase.from('services').upsert(changedServices));
  }

  const changedClients = changedRows('clients', toClient);
  if (changedClients.length) {
    parentUpserts.push(supabase.from('clients').upsert(changedClients));
  }

  const parentResults = await Promise.all(parentUpserts);
  const parentError = parentResults.find((result) => result.error)?.error;
  if (parentError) {
    return { ids: lastIds, error: parentError };
  }

  const changedSales = changedRows('sales', toSale);
  if (changedSales.length) {
    const { error: salesError } = await supabase
      .from('sales')
      .upsert(changedSales);
    if (salesError) {
      return { ids: lastIds, error: salesError };
    }
  }

  // Suppressions : les ventes d'abord, puis les tables parentes.
  const removed = (key) =>
    (lastIds[key] || []).filter((id) => !nextIds[key].includes(id));

  const removedSales = removed('sales');
  if (removedSales.length) {
    const { error: deleteSalesError } = await supabase
      .from('sales')
      .delete()
      .in('id', removedSales);
    if (deleteSalesError) {
      return { ids: lastIds, error: deleteSalesError };
    }
  }

  const deletions = [];
  const removedClients = removed('clients');
  if (removedClients.length) {
    deletions.push(supabase.from('clients').delete().in('id', removedClients));
  }
  const removedServices = removed('services');
  if (removedServices.length) {
    deletions.push(supabase.from('services').delete().in('id', removedServices));
  }
  const removedWorkers = removed('workers');
  if (removedWorkers.length) {
    deletions.push(supabase.from('workers').delete().in('id', removedWorkers));
  }

  if (deletions.length) {
    const deleteResults = await Promise.all(deletions);
    const deleteError = deleteResults.find((result) => result.error)?.error;
    if (deleteError) {
      return { ids: lastIds, error: deleteError };
    }
  }

  return { ids: nextIds, error: null };
}
