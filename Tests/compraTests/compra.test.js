jest.mock('../../Backend/src/middleware/requireAuth', () => require('../helpers/authenticatedUser')(1));

const request = require('supertest');

jest.mock('../../Backend/src/config/database.js', () => {
    const sql = jest.fn();
    sql.query = jest.fn();
    sql.transaction = jest.fn();
    return sql;
});

jest.mock('../../Backend/src/repositories/compraRepository.js', () => {
    class CompraNaoEncontradaError extends Error {
        constructor() {
            super('Compra não encontrada.');
            this.name = 'CompraNaoEncontradaError';
        }
    }

    class ItemCompraNaoEncontradoError extends Error {
        constructor() {
            super('Item não encontrado para essa compra.');
            this.name = 'ItemCompraNaoEncontradoError';
        }
    }

    class GranularidadeInvalidaError extends Error {}
    class ItemCompraConflitoError extends Error {}
    class ItemJaUsadoEmReceitaError extends Error {}

    return {
        listarComprasUsuario: jest.fn(),
        listarCompraPorId: jest.fn(),
        atualizarCompraPorId: jest.fn(),
        atualizarPorCompraId: jest.fn(),
        atualizarInstanciasPorCompraId: jest.fn(),
        CompraNaoEncontradaError,
        ItemCompraNaoEncontradoError,
        GranularidadeInvalidaError,
        ItemCompraConflitoError,
        ItemJaUsadoEmReceitaError
    };
});

const {
    listarComprasUsuario,
    listarCompraPorId,
    atualizarCompraPorId,
    atualizarPorCompraId,
    atualizarInstanciasPorCompraId,
    CompraNaoEncontradaError,
    ItemCompraNaoEncontradoError,
    GranularidadeInvalidaError,
    ItemCompraConflitoError,
    ItemJaUsadoEmReceitaError
} = require('../../Backend/src/repositories/compraRepository');
const app = require('../../Backend/src/app');

const endpoint = '/api/compras/2/items/1?usuario_id=1';
const bulkEndpoint = '/api/compras/2/items?usuario_id=1';
const compraEndpoint = '/api/compras/2?usuario_id=1';
const listaComprasEndpoint = '/api/compras?usuario_id=1';

// =============================================================================
// READ
describe('GET /api/compras', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('retorna 500 para erro em compraRepository', async () => {
        listarComprasUsuario.mockRejectedValue(
            new Error('Falha de conexão.')
        );

        const response = await request(app)
            .get(listaComprasEndpoint);

        expect(response.status).toBe(500);
        expect(response.body).toEqual({
            erro: 'Erro ao buscar compras no banco de dados'
        });
        expect(listarComprasUsuario).toHaveBeenCalledWith(1);
    });

    test('retorna 200 para lista vazia de compras', async () => {
        const compras = [];
        listarComprasUsuario.mockResolvedValue(compras);

        const response = await request(app)
            .get(listaComprasEndpoint);

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual(compras);
        expect(listarComprasUsuario).toHaveBeenCalledWith(1);
    });

    test('retorna 200 para lista com todas as linhas das compras e itens', async () => {
        const compras = [
            {
                id: 2,
                usuario_id: 1,
                data_compra: '2026-09-19T14:30:00.000Z',
                valor_total: 165.0,
                estabelecimento: 'Atacadao',
                item_id: 10,
                nome_item: 'Arroz',
                quantidade: '2.00',
                valor_unitario: '11.00',
                username: 'usuario-teste'
            },
            {
                id: 2,
                usuario_id: 1,
                data_compra: '2026-09-19T14:30:00.000Z',
                valor_total: 165.0,
                estabelecimento: 'Atacadao',
                item_id: 11,
                nome_item: 'Feijão',
                quantidade: '1.00',
                valor_unitario: '8.00',
                username: 'usuario-teste'
            },
            {
                id: 4,
                usuario_id: 1,
                data_compra: '2026-11-27T10:02:00.000Z',
                valor_total: 432.2,
                estabelecimento: 'Assai',
                item_id: 12,
                nome_item: 'Leite',
                quantidade: '1.00',
                valor_unitario: '6.00',
                username: 'usuario-teste'
            }
        ];
        listarComprasUsuario.mockResolvedValue(compras);

        const response = await request(app)
            .get(listaComprasEndpoint);

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual(compras);
        expect(listarComprasUsuario).toHaveBeenCalledWith(1);
    });
});

describe('GET /api/compras/:compraId', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('retorna 500 para erro em compraRepository', async () => {
        listarCompraPorId.mockRejectedValue(
            new Error('Falha de conexão.')
        );

        const response = await request(app)
            .get(compraEndpoint);

        expect(response.status).toBe(500);
        expect(response.body).toEqual({
            erro: 'Erro ao buscar itens da compra'
        });
        expect(listarCompraPorId).toHaveBeenCalledWith(1, 2);
    });

    test.each(['/api/compras/abc', '/api/compras/0'])(
        'retorna 400 para ID inválido em %s',
        async (url) => {
            const response = await request(app).get(`${url}?usuario_id=1`);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                erro: 'compraId deve ser um inteiro positivo.'
            });
            expect(listarCompraPorId).not.toHaveBeenCalled();
        }
    );

    test('retorna 404 para compra nao existente', async () => {
        listarCompraPorId.mockRejectedValue(
            new CompraNaoEncontradaError()
        );

        const response = await request(app)
            .get(compraEndpoint);

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            erro: 'Compra não encontrada'
        });
        expect(listarCompraPorId).toHaveBeenCalledWith(1, 2);
    });

    test('retorna 200 para compra existente', async () => {
        const compra = [
            {
                id: 2,
                usuario_id: 1,
                data_compra: '2026-09-19T14:30:00.000Z',
                valor_total: 165.0,
                estabelecimento: 'Atacadao',
                item_id: 10,
                nome_item: 'Arroz',
                quantidade: '2.00',
                valor_unitario: '11.00',
                username: 'usuario-teste'
            },
            {
                id: 2,
                usuario_id: 1,
                data_compra: '2026-09-19T14:30:00.000Z',
                valor_total: 165.0,
                estabelecimento: 'Atacadao',
                item_id: 11,
                nome_item: 'Feijão',
                quantidade: '1.00',
                valor_unitario: '8.00',
                username: 'usuario-teste'
            }
        ];
        listarCompraPorId.mockResolvedValue(compra);

        const response = await request(app)
            .get(compraEndpoint);

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual(compra);
        expect(listarCompraPorId).toHaveBeenCalledWith(1, 2);
    });
});
// =============================================================================

// =============================================================================
// UPDATE
describe('PATCH /api/compras/:compraId', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('retorna 400 para compraId inválido antes de consultar o repositório', async () => {
        const response = await request(app)
            .patch('/api/compras/abc?usuario_id=1')
            .send({ estabelecimento: 'Mercado Central' });

        expect(response.status).toBe(400);
        expect(response.body.erro).toBe(
            'compraId deve ser um inteiro positivo.'
        );
        expect(atualizarCompraPorId).not.toHaveBeenCalled();
    });

    test('retorna 400 quando nenhum campo é enviado', async () => {
        const response = await request(app)
            .patch(compraEndpoint)
            .send({});

        expect(response.status).toBe(400);
        expect(atualizarCompraPorId).not.toHaveBeenCalled();
    });

    test('retorna 400 para campos desconhecidos', async () => {
        const response = await request(app)
            .patch(compraEndpoint)
            .send({ valor_total: 100 });

        expect(response.status).toBe(400);
        expect(response.body.erro).toBe(
            'Campos não permitidos: valor_total.'
        );
        expect(atualizarCompraPorId).not.toHaveBeenCalled();
    });

    test.each([
        ['data não textual', { data_compra: 20260919 }],
        ['data inexistente', { data_compra: '2026-02-29' }],
        ['data fora do padrão ISO', { data_compra: '19/09/2026' }],
        ['horário inexistente', { data_compra: '2026-09-19T25:00:00' }],
        ['estabelecimento não textual', { estabelecimento: 10 }],
        ['estabelecimento vazio', { estabelecimento: '   ' }],
        ['estabelecimento acima do limite', { estabelecimento: 'a'.repeat(51) }]
    ])('rejeita %s antes de consultar o repositório', async (_caseName, body) => {
        const response = await request(app)
            .patch(compraEndpoint)
            .send(body);

        expect(response.status).toBe(400);
        expect(atualizarCompraPorId).not.toHaveBeenCalled();
    });

    test('atualiza parcialmente data e estabelecimento', async () => {
        const compra = {
            id: 2,
            data_compra: '2026-09-19T14:30:00.000Z',
            estabelecimento: 'Mercado Central'
        };
        atualizarCompraPorId.mockResolvedValue(compra);

        const response = await request(app)
            .patch(compraEndpoint)
            .send({
                data_compra: '2026-09-19T14:30:00.000Z',
                estabelecimento: 'Mercado Central'
            });

        expect(response.status).toBe(200);
        expect(atualizarCompraPorId).toHaveBeenCalledWith(1, 2, {
            data_compra: '2026-09-19T14:30:00.000Z',
            estabelecimento: 'Mercado Central'
        });
        expect(response.body.data).toEqual(compra);
    });

    test('aceita uma data sem horário e null para remover o estabelecimento', async () => {
        atualizarCompraPorId.mockResolvedValue({
            id: 2,
            data_compra: '2026-09-19',
            estabelecimento: null
        });

        const response = await request(app)
            .patch(compraEndpoint)
            .send({
                data_compra: '2026-09-19',
                estabelecimento: null
            });

        expect(response.status).toBe(200);
        expect(atualizarCompraPorId).toHaveBeenCalledWith(1, 2, {
            data_compra: '2026-09-19',
            estabelecimento: null
        });
    });

    test('retorna 404 quando a compra não existe', async () => {
        atualizarCompraPorId.mockRejectedValue(
            new CompraNaoEncontradaError()
        );

        const response = await request(app)
            .patch(compraEndpoint)
            .send({ estabelecimento: 'Mercado Central' });

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            erro: 'Compra não encontrada.'
        });
    });

    test('mantém 500 para outras falhas do repositório', async () => {
        atualizarCompraPorId.mockRejectedValue(
            new Error('Falha de conexão')
        );

        const response = await request(app)
            .patch(compraEndpoint)
            .send({ estabelecimento: 'Mercado Central' });

        expect(response.status).toBe(500);
        expect(response.body).toEqual({
            erro: 'Erro ao atualizar compra no banco'
        });
    });
});

describe('PATCH /api/compras/:compraId/items/:itemId', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('retorna 400 para compraId inválido antes de consultar o repositório', async () => {
        const response = await request(app)
            .patch('/api/compras/0/items/1?usuario_id=1')
            .send({ quantidade: 2 });

        expect(response.status).toBe(400);
        expect(response.body.erro).toBe(
            'compraId deve ser um inteiro positivo.'
        );
        expect(atualizarPorCompraId).not.toHaveBeenCalled();
    });

    test('retorna 400 para itemId inválido antes de consultar o repositório', async () => {
        const response = await request(app)
            .patch('/api/compras/2/items/abc?usuario_id=1')
            .send({ quantidade: 2 });

        expect(response.status).toBe(400);
        expect(response.body.erro).toBe(
            'itemId deve ser um inteiro positivo.'
        );
        expect(atualizarPorCompraId).not.toHaveBeenCalled();
    });

    test('retorna 400 quando nenhum campo de atualização é enviado', async () => {
        const response = await request(app)
            .patch(endpoint)
            .send({});

        expect(response.status).toBe(400);
        expect(atualizarPorCompraId).not.toHaveBeenCalled();
    });

    test('retorna 400 quando um campo desconhecido é enviado', async () => {
        const response = await request(app)
            .patch(endpoint)
            .send({ preco: 10 });

        expect(response.status).toBe(400);
        expect(response.body.erro).toBe('Campos não permitidos: preco.');
        expect(atualizarPorCompraId).not.toHaveBeenCalled();
    });

    test.each([
        ['quantidade textual', { quantidade: '2' }],
        ['quantidade igual a zero', { quantidade: 0 }],
        ['quantidade negativa', { quantidade: -1 }],
        ['preço total textual', { preco_total_item: '10.50' }],
        ['preço total negativo', { preco_total_item: -0.01 }],
        ['preço total com mais de duas casas', { preco_total_item: 10.005 }],
        ['nome não textual', { nome_item: 10 }],
        ['nome vazio', { nome_item: '   ' }],
        ['nome acima do limite', { nome_item: 'a'.repeat(101) }],
        ['unidade não textual', { unidade_de_medida: 1 }],
        ['unidade vazia', { unidade_de_medida: '   ' }],
        ['unidade acima do limite', { unidade_de_medida: 'a'.repeat(21) }],
        ['validade não textual', { validade_estimada: 20260919 }],
        ['validade inexistente', { validade_estimada: '2026-02-29' }],
        ['validade fora do formato ISO', { validade_estimada: '19/09/2026' }]
    ])('rejeita %s antes de consultar o repositório', async (_caseName, body) => {
        const response = await request(app)
            .patch(endpoint)
            .send(body);

        expect(response.status).toBe(400);
        expect(atualizarPorCompraId).not.toHaveBeenCalled();
    });

    test('aceita os tipos válidos e converte os IDs para números', async () => {
        const resultado = {
            item: { id: 1, quantidade: '2.50' },
            compra: { id: 2, valor_total: '25.00' }
        };
        atualizarPorCompraId.mockResolvedValue(resultado);

        const response = await request(app)
            .patch(endpoint)
            .send({
                quantidade: 2.5,
                preco_total_item: 25,
                nome_item: 'Arroz',
                unidade_de_medida: 'kg',
                validade_estimada: '2026-09-19'
            });

        expect(response.status).toBe(200);
        expect(atualizarPorCompraId).toHaveBeenCalledWith(1, 1, 2, {
            quantidade: 2.5,
            preco_total_item: 25,
            nome_item: 'Arroz',
            unidade_de_medida: 'kg',
            validade_estimada: '2026-09-19'
        });
        expect(response.body.data).toEqual(resultado);
    });

    test('aceita null para remover a validade estimada', async () => {
        atualizarPorCompraId.mockResolvedValue({
            item: { id: 1, validade_estimada: null },
            compra: { id: 2, valor_total: '10.00' }
        });

        const response = await request(app)
            .patch(endpoint)
            .send({ validade_estimada: null });

        expect(response.status).toBe(200);
        expect(atualizarPorCompraId).toHaveBeenCalledWith(1, 1, 2, {
            quantidade: undefined,
            preco_total_item: undefined,
            nome_item: undefined,
            unidade_de_medida: undefined,
            validade_estimada: null
        });
    });

    test('retorna 404 quando o item não pertence à compra', async () => {
        atualizarPorCompraId.mockRejectedValue(
            new ItemCompraNaoEncontradoError()
        );

        const response = await request(app)
            .patch(endpoint)
            .send({ quantidade: 2 });

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            erro: 'Item não encontrado para essa compra.'
        });
    });

    test('retorna 400 para medida incompatível com o tipo do item', async () => {
        atualizarPorCompraId.mockRejectedValue(new GranularidadeInvalidaError('Medida inválida'));
        const response = await request(app).patch(endpoint).send({ quantidade: 1.5 });
        expect(response.status).toBe(400);
    });

    test('retorna 409 ao tentar corrigir quantidade original após consumo', async () => {
        atualizarPorCompraId.mockRejectedValue(new ItemCompraConflitoError('Item já consumido'));
        const response = await request(app).patch(endpoint).send({ quantidade: 4 });
        expect(response.status).toBe(409);
    });

    test('retorna 409 ao tentar renomear item usado em receita', async () => {
        atualizarPorCompraId.mockRejectedValue(
            new ItemJaUsadoEmReceitaError('O nome do item não pode ser alterado após seu uso em uma receita.')
        );
        const response = await request(app).patch(endpoint).send({ nome_item: 'Outro' });
        expect(response.status).toBe(409);
        expect(response.body.erro).toMatch(/uso em uma receita/);
    });

    test('mantém 500 para outras falhas do repositório', async () => {
        atualizarPorCompraId.mockRejectedValue(
            new Error('Falha de conexão')
        );

        const response = await request(app)
            .patch(endpoint)
            .send({ quantidade: 2 });

        expect(response.status).toBe(500);
        expect(response.body).toEqual({
            erro: 'Erro ao atualizar itens da compra no banco'
        });
    });
});

describe('PATCH /api/compras/:compraId/items', () => {
    const itemBusca = {
        nome_item: 'Produto',
        quantidade: 0.5,
        unidade_de_medida: 'kg',
        valor_unitario: 20,
        validade_estimada: null
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test.each([
        ['quantidade', { quantidade: 1 }],
        ['unidade', { unidade_de_medida: 'g' }],
        ['tipo de medida', { tipo_medida: 'unitaria' }]
    ])('rejeita atualização coletiva de %s', async (_field, novosValores) => {
        const response = await request(app)
            .patch(bulkEndpoint)
            .send({ itemBusca, novosValores });

        expect(response.status).toBe(400);
        expect(atualizarInstanciasPorCompraId).not.toHaveBeenCalled();
    });

    test('exige unidade de medida no seletor para não misturar embalagens', async () => {
        const { unidade_de_medida, ...buscaSemUnidade } = itemBusca;
        const response = await request(app)
            .patch(bulkEndpoint)
            .send({ itemBusca: buscaSemUnidade, novosValores: { nome_item: 'Outro' } });

        expect(response.status).toBe(400);
        expect(atualizarInstanciasPorCompraId).not.toHaveBeenCalled();
    });

    test('valida os tipos do seletor antes de consultar o repositório', async () => {
        const response = await request(app)
            .patch(bulkEndpoint)
            .send({
                itemBusca: { ...itemBusca, quantidade: '0.5' },
                novosValores: { nome_item: 'Outro' }
            });

        expect(response.status).toBe(400);
        expect(atualizarInstanciasPorCompraId).not.toHaveBeenCalled();
    });

    test('rejeita preço de busca ou de edição coletiva com precisão incompatível', async () => {
        for (const body of [
            { itemBusca: { ...itemBusca, valor_unitario: 20.00000000001 }, novosValores: { nome_item: 'Outro' } },
            { itemBusca, novosValores: { preco_total_item: 18.005 } }
        ]) {
            const response = await request(app).patch(bulkEndpoint).send(body);
            expect(response.status).toBe(400);
        }
        expect(atualizarInstanciasPorCompraId).not.toHaveBeenCalled();
    });

    test('aceita apenas metadados compartilhados e permite remover a validade', async () => {
        const resultado = { itens: [{ id: 1 }, { id: 2 }], compra: { id: 2 } };
        atualizarInstanciasPorCompraId.mockResolvedValue(resultado);

        const response = await request(app)
            .patch(bulkEndpoint)
            .send({
                itemBusca,
                novosValores: {
                    nome_item: 'Outro',
                    preco_total_item: 18,
                    validade_estimada: null
                }
            });

        expect(response.status).toBe(200);
        expect(atualizarInstanciasPorCompraId).toHaveBeenCalledWith(1, 2, {
            ...itemBusca
        }, {
            nome_item: 'Outro',
            preco_total_item: 18,
            validade_estimada: null
        });
        expect(response.body.data).toEqual(resultado);
    });

    test('retorna 404 se nenhuma instância corresponder ao seletor', async () => {
        atualizarInstanciasPorCompraId.mockRejectedValue(new ItemCompraNaoEncontradoError());
        const response = await request(app)
            .patch(bulkEndpoint)
            .send({ itemBusca, novosValores: { preco_total_item: 18 } });

        expect(response.status).toBe(404);
    });

    test('retorna 409 sem renomear o grupo quando há item usado em receita', async () => {
        atualizarInstanciasPorCompraId.mockRejectedValue(
            new ItemJaUsadoEmReceitaError('O nome do item não pode ser alterado após seu uso em uma receita.')
        );
        const response = await request(app)
            .patch(bulkEndpoint)
            .send({ itemBusca, novosValores: { nome_item: 'Outro' } });

        expect(response.status).toBe(409);
        expect(response.body.erro).toMatch(/uso em uma receita/);
    });

    test('retorna 500 se o repositório falhar inesperadamente', async () => {
        atualizarInstanciasPorCompraId.mockRejectedValue(new Error('Banco indisponível'));
        const response = await request(app)
            .patch(bulkEndpoint)
            .send({ itemBusca, novosValores: { preco_total_item: 18 } });

        expect(response.status).toBe(500);
        expect(response.body.erro).toBe('Erro ao atualizar itens da compra no banco');
    });
});
// =============================================================================

// A identificação enviada pelo cliente não substitui a sessão.
describe('Compra user identification', () => {
    beforeEach(() => jest.clearAllMocks());
    test.each([undefined, '', '0', '-1', '1.5', 'abc', '9007199254740992'])(
        'recusa requisição sem sessão mesmo com usuario_id %s', async (usuario_id) => {
            const response = await request(app).get('/api/compras')
                .set('X-Test-User', 'anonymous')
                .query(usuario_id === undefined ? {} : { usuario_id });
            expect(response.status).toBe(401);
            expect(listarComprasUsuario).not.toHaveBeenCalled();
        }
    );
    test.each([7, 42])('lista compras do usuário autenticado %s', async (usuario_id) => {
        listarComprasUsuario.mockResolvedValue([]);
        const response = await request(app).get('/api/compras').set('X-Test-User', String(usuario_id)).query({ usuario_id: 999 });
        expect(response.status).toBe(200);
        expect(listarComprasUsuario).toHaveBeenCalledWith(usuario_id);
    });
});
