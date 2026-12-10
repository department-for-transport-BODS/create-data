import { NextApiResponse } from 'next';
import { getAndValidateNoc, redirectTo } from '../../utils/apiUtils';
import { NextApiRequestWithSession } from '../../interfaces';
import { getProductById } from '../../data/auroradb';
import { buildExportName, triggerExport } from '../../utils/apiUtils/export';

export default async (req: NextApiRequestWithSession, res: NextApiResponse): Promise<void> => {
    const noc = getAndValidateNoc(req, res);
    const productIdsFromReq: string[] | undefined | string = req.body.productsToExport;
    const isMultiOperatorExternal: string | undefined = req.body.isMultiOperatorExternal;

    if (!productIdsFromReq || productIdsFromReq.length === 0) {
        if (isMultiOperatorExternal === 'true') {
            redirectTo(res, '/products/selectMultiOperatorExports');
            return;
        }

        redirectTo(res, '/products/selectExports');
        return;
    }

    let productIds: string[] = [];

    if (typeof productIdsFromReq === 'string') {
        productIds = [productIdsFromReq];
    } else {
        productIds = productIdsFromReq;
    }

    const products = await Promise.all(productIds.map(async (productId) => await getProductById(noc, productId)));

    const exportName = buildExportName(noc);
    const links = products.map((product) => product.matchingJsonLink);

    await triggerExport({ noc, paths: links, exportPrefix: exportName });

    redirectTo(res, `/products/exports?exportStarted=${encodeURIComponent(exportName)}`);
    return;
};
