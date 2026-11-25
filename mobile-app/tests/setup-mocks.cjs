const fs = require('fs');
const Module = require('module');
const ts = require('typescript');
const originalLoad = Module._load;

function compileTsExtension(mod, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      resolveJsonModule: true,
    },
  });
  return mod._compile(transpiled.outputText, filename);
}

require.extensions['.ts'] = compileTsExtension;
require.extensions['.tsx'] = compileTsExtension;

const storageMap = new Map();
let interactionRows = [];
let coupleStatesMap = new Map();
let coupleStatesTableMissing = false;
let seq = 1;

global.__kmrgTestEnv = {
  reset() {
    storageMap.clear();
    interactionRows = [];
    coupleStatesMap.clear();
    coupleStatesTableMissing = false;
    seq = 1;
  },
  getStorageMap() {
    return storageMap;
  },
  getInteractions() {
    return interactionRows;
  },
  seedInteractions(rows) {
    interactionRows = rows.map((r, idx) => ({
      id: r.id || `seed-${idx + 1}`,
      created_at: r.created_at || new Date(Date.now() - (rows.length - idx) * 1000).toISOString(),
      ...r,
    }));
  },
  getCoupleStates() {
    return Array.from(coupleStatesMap.values());
  },
  setCoupleStatesTableMissing(missing) {
    coupleStatesTableMissing = Boolean(missing);
  },
  seedCoupleState(row) {
    if (row && row.state_key) {
      coupleStatesMap.set(row.state_key, {
        updated_at: row.updated_at || new Date().toISOString(),
        ...row,
      });
    }
  },
};

const asyncStorageMock = {
  async getItem(key) {
    return storageMap.has(key) ? storageMap.get(key) : null;
  },
  async setItem(key, val) {
    storageMap.set(key, String(val));
  },
  async removeItem(key) {
    storageMap.delete(key);
  },
  async clear() {
    storageMap.clear();
  },
};

function createInteractionsQuery() {
  const filters = {};
  let orderAsc = false;
  let maxRows = 100;

  const query = {
    select() {
      return query;
    },
    eq(col, val) {
      filters[col] = val;
      return query;
    },
    order(_col, opts) {
      orderAsc = Boolean(opts && opts.ascending);
      return query;
    },
    limit(n) {
      maxRows = n;
      return query;
    },
    then(resolve, reject) {
      try {
        let rows = interactionRows.filter((row) =>
          Object.entries(filters).every(([k, v]) => row[k] === v)
        );
        rows = [...rows].sort((a, b) => {
          const cmp = String(a.created_at).localeCompare(String(b.created_at));
          return orderAsc ? cmp : -cmp;
        });
        rows = rows.slice(0, maxRows);
        resolve({ data: rows, error: null });
      } catch (err) {
        if (reject) reject(err);
      }
    },
  };
  return query;
}

function createCoupleStatesQuery() {
  const filters = {};
  let maxRows = 100;

  const query = {
    select() {
      return query;
    },
    eq(col, val) {
      filters[col] = val;
      return query;
    },
    limit(n) {
      maxRows = n;
      return query;
    },
    async upsert(row) {
      if (coupleStatesTableMissing) {
        return { data: null, error: { code: '42P01', message: 'relation "couple_states" does not exist' } };
      }
      if (row && row.state_key) {
        coupleStatesMap.set(row.state_key, {
          updated_at: row.updated_at || new Date().toISOString(),
          ...row,
        });
      }
      return { data: [row], error: null };
    },
    then(resolve, reject) {
      try {
        if (coupleStatesTableMissing) {
          resolve({ data: null, error: { code: '42P01', message: 'relation "couple_states" does not exist' } });
          return;
        }
        let rows = Array.from(coupleStatesMap.values()).filter((row) =>
          Object.entries(filters).every(([k, v]) => row[k] === v)
        );
        rows = rows.slice(0, maxRows);
        resolve({ data: rows, error: null });
      } catch (err) {
        if (reject) reject(err);
      }
    },
  };
  return query;
}

const supabaseClientMock = {
  from(table) {
    if (table === 'couple_states') {
      return createCoupleStatesQuery();
    }
    if (table !== 'interactions') {
      return createInteractionsQuery();
    }
    return {
      ...createInteractionsQuery(),
      async insert(rows) {
        for (const r of rows) {
          interactionRows.push({
            id: `row-${seq++}`,
            created_at: new Date(Date.now() + seq * 10).toISOString(),
            ...r,
          });
        }
        return { data: rows, error: null };
      },
    };
  },
  channel() {
    const ch = {
      on() {
        return ch;
      },
      subscribe() {
        return ch;
      },
      presenceState() {
        return {};
      },
      async track() {
        return 'ok';
      },
    };
    return ch;
  },
  async removeChannel() {},
};

const noopComp = () => null;

const reactNativeMock = {
  Platform: {
    OS: 'android',
    select: (obj) => (obj && (obj.android ?? obj.default ?? obj.ios)) || '',
  },
  StyleSheet: {
    create: (s) => s,
    absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  },
  Dimensions: {
    get: () => ({ width: 390, height: 844 }),
  },
  PanResponder: {
    create: (cfg) => ({ panHandlers: cfg || {} }),
  },
  View: noopComp,
  Text: noopComp,
  Modal: noopComp,
  TouchableOpacity: noopComp,
  ScrollView: noopComp,
  Pressable: noopComp,
};

const svgMock = new Proxy(
  {},
  {
    get(_target, prop) {
      return prop === '__esModule' ? true : noopComp;
    },
  }
);

Module._load = function patchedLoad(request, parent, isMain) {
  if (request === '@react-native-async-storage/async-storage') {
    return { __esModule: true, default: asyncStorageMock };
  }
  if (request === '@supabase/supabase-js') {
    return { createClient: () => supabaseClientMock };
  }
  if (request === 'react-native') {
    return reactNativeMock;
  }
  if (request === 'react-native-svg') {
    return svgMock;
  }
  if (request === 'expo-linear-gradient') {
    return { LinearGradient: noopComp };
  }
  if (request === 'expo-haptics') {
    return {
      impactAsync: async () => {},
      notificationAsync: async () => {},
      selectionAsync: async () => {},
      ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
      NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
    };
  }
  if (request === 'lucide-react-native') {
    return new Proxy({}, { get: (_t, prop) => (prop === '__esModule' ? true : noopComp) });
  }
  if (request.endsWith('/NotificationService') || request === './NotificationService') {
    return { dispatchOutgoingSyncPushNotification: async () => {} };
  }
  return originalLoad.call(this, request, parent, isMain);
};
