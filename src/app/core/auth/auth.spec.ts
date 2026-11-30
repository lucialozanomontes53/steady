import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService, AuthStatus, authErrorMessage } from './auth.service';
import { SUPABASE } from './supabase.client';

describe('guards de acceso', () => {
  const status = signal<AuthStatus>('signed-out');

  function run(guard: typeof authGuard) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { status } }],
    });
    return TestBed.runInInjectionContext(() => guard({} as never, { url: '/' } as never));
  }

  it('sin sesión manda a /entrar', () => {
    status.set('signed-out');
    const result = run(authGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/entrar');
  });

  it('con sesión o en modo local deja pasar', () => {
    status.set('signed-in');
    expect(run(authGuard)).toBe(true);
    TestBed.resetTestingModule();
    status.set('disabled');
    expect(run(authGuard)).toBe(true);
  });

  it('la pantalla de acceso solo se ve sin sesión', () => {
    status.set('signed-in');
    const result = run(guestGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/');
    TestBed.resetTestingModule();
    status.set('signed-out');
    expect(run(guestGuard)).toBe(true);
  });
});

describe('AuthService', () => {
  function setup(session: unknown) {
    let listener: (event: string, session: unknown) => void = () => {};
    const client = {
      auth: {
        getSession: async () => ({ data: { session } }),
        onAuthStateChange: (fn: typeof listener) => {
          listener = fn;
          return { data: { subscription: { unsubscribe() {} } } };
        },
        signInWithIdToken: vi.fn(async () => ({ data: {}, error: null })),
        signUp: vi.fn(async () => ({ data: { session: null }, error: null })),
        signInWithPassword: vi.fn(async () => ({
          data: {},
          error: { code: 'invalid_credentials', message: 'Invalid login credentials' },
        })),
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE, useValue: client }] });
    return { auth: TestBed.inject(AuthService), emit: (s: unknown) => listener('X', s), client };
  }

  it('recupera la sesión guardada', async () => {
    const { auth } = setup({ user: { id: 'u1', email: 'lu@example.com' } });
    expect(auth.status()).toBe('loading');
    await auth.init();
    expect(auth.status()).toBe('signed-in');
    expect(auth.email()).toBe('lu@example.com');
  });

  it('saca nombre, foto y método de acceso del usuario', async () => {
    const { auth } = setup({
      user: {
        id: 'u1',
        email: 'lu@example.com',
        app_metadata: { provider: 'google', providers: ['google'] },
        user_metadata: { full_name: 'Lu', avatar_url: 'https://foto.example/lu.png' },
      },
    });
    await auth.init();
    expect(auth.displayName()).toBe('Lu');
    expect(auth.avatarUrl()).toBe('https://foto.example/lu.png');
    expect(auth.providers()).toEqual(['google']);
  });

  it('si la cuenta es de correo con Google vinculado, usa la foto de Google', async () => {
    const { auth } = setup({
      user: {
        id: 'u1',
        email: 'lu@example.com',
        user_metadata: {},
        identities: [
          { provider: 'email', identity_data: { email: 'lu@example.com' } },
          {
            provider: 'google',
            identity_data: { full_name: 'Lu G', picture: 'https://foto.example/g.png' },
          },
        ],
      },
    });
    await auth.init();
    expect(auth.avatarUrl()).toBe('https://foto.example/g.png');
    expect(auth.displayName()).toBe('Lu G');
  });

  it('avisa solo cuando cambia el usuario', async () => {
    vi.useFakeTimers();
    const { auth, emit } = setup(null);
    await auth.init();
    const seen: (string | null)[] = [];
    auth.onUserChange((id) => seen.push(id));
    emit({ user: { id: 'u1' } });
    emit({ user: { id: 'u1' } }); // refresco del token: mismo usuario
    emit(null);
    vi.runAllTimers();
    expect(seen).toEqual(['u1', null]);
    vi.useRealTimers();
  });

  it('el registro avisa si hay que confirmar el correo', async () => {
    const { auth } = setup(null);
    await expect(auth.signUp('a@b.es', '12345678')).resolves.toEqual({
      ok: true,
      needsConfirmation: true,
    });
  });

  it('entra con el ID token de Google y su nonce', async () => {
    const { auth, client } = setup(null);
    await expect(auth.signInWithGoogleIdToken('tok', 'n1')).resolves.toEqual({ ok: true });
    expect(client.auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'google',
      token: 'tok',
      nonce: 'n1',
    });
  });

  it('traduce los errores', async () => {
    const { auth } = setup(null);
    await expect(auth.signInWithPassword('a@b.es', 'x')).resolves.toEqual({
      ok: false,
      message: 'Correo o contraseña incorrectos.',
    });
    expect(authErrorMessage({ code: 'lo_que_sea', message: '' })).toContain('Inténtalo');
  });
});

describe('ruta de vuelta tras iniciar sesión', () => {
  beforeEach(() => sessionStorage.clear());

  it('vuelve a la sección que se intentaba abrir y solo una vez', async () => {
    const { rememberReturnUrl, takeReturnUrl } = await import('./return-url');
    rememberReturnUrl('/calendario');
    expect(takeReturnUrl()).toBe('/calendario');
    expect(takeReturnUrl()).toBe('/');
  });

  it('por defecto va al Resumen y no acepta rutas externas', async () => {
    const { rememberReturnUrl, takeReturnUrl } = await import('./return-url');
    expect(takeReturnUrl()).toBe('/');
    rememberReturnUrl('//otra-web.com');
    rememberReturnUrl('/entrar');
    expect(takeReturnUrl()).toBe('/');
  });

  it('el guard recuerda la sección al mandar a /entrar', async () => {
    const { takeReturnUrl } = await import('./return-url');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { status: signal<AuthStatus>('signed-out') } },
      ],
    });
    TestBed.runInInjectionContext(() => authGuard({} as never, { url: '/plan' } as never));
    expect(takeReturnUrl()).toBe('/plan');
  });
});
