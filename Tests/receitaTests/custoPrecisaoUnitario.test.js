jest.mock('../../Backend/src/config/database', () => jest.fn());
jest.mock('../../Backend/src/config/transactionDatabase', () => ({ connect: jest.fn() }));

const sql = require('../../Backend/src/config/database');
const {
    getGastoPorReceitaRepo,
    getGastoReceitaRepo,
    listarPreparosPorUsuario
} = require('../../Backend/src/repositories/receitaRepository');

const EXPRESSAO_CUSTO_PROPORCIONAL =
    'rpe.quantidade_gasta * ROUND(i.quantidade * i.valor_unitario, 2) / i.quantidade';

beforeEach(() => jest.clearAllMocks());

test('calcula custos por receita usando o total persistido da linha', async () => {
    sql.mockResolvedValue([]);

    await getGastoPorReceitaRepo({ usuarioId: 7 });

    const consulta = sql.mock.calls[0][0].join('?');
    expect(consulta).toContain(EXPRESSAO_CUSTO_PROPORCIONAL);
});

test('calcula custo de cada preparo sem erro de arredondamento do unitário', async () => {
    sql.mockResolvedValueOnce([{ id: 42, nome: 'Receita' }]).mockResolvedValueOnce([]);

    await getGastoReceitaRepo({ receitaId: 42, usuarioId: 7 });

    const consulta = sql.mock.calls[1][0].join('?');
    expect(consulta).toContain(EXPRESSAO_CUSTO_PROPORCIONAL);
});

test('lista custos de preparos usando o mesmo cálculo proporcional', async () => {
    sql.mockResolvedValue([]);

    await listarPreparosPorUsuario(7);

    const consulta = sql.mock.calls[0][0].join('?');
    expect(consulta).toContain(EXPRESSAO_CUSTO_PROPORCIONAL);
});
