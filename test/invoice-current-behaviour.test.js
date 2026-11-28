'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

test('CURRENT BEHAVIOUR: checkout applies HSN GST after subtotal coupon discount', function () {
  var items = [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 10 }];

  var billed = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual({
    subtotal: billed.subtotal,
    discount: billed.discount,
    taxable: billed.taxable,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total
  }, {
    subtotal: 1000,
    discount: 100,
    taxable: 900,
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    total: 945
  });
});

test('invoice uses checkout HSN GST and subtotal-based percentage discount', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 10 }]
  };

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    tax: printed.tax,
    cgst: printed.cgst,
    sgst: printed.sgst,
    discount: printed.discount,
    total: printed.total
  }, {
    tax: 45,
    cgst: 22.5,
    sgst: 22.5,
    discount: 100,
    total: 945
  });
  assert.equal(billed.total, 945);
  assert.equal(printed.total, billed.total);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.rows[0].lineTax, 45);
});

test('invoice total and GST match the figures billed at checkout', function () {
  var items = [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1 }];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var printed = invoice.computeInvoiceFigures({ coupon: 'SAVE10', items: items });

  assert.equal(printed.subtotal, billed.subtotal);
  assert.equal(printed.discount, billed.discount);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.cgst, billed.cgst);
  assert.equal(printed.sgst, billed.sgst);
  assert.equal(printed.total, billed.total);
});

test('invoice excludes inactive coupons using checkout coupon rules', function () {
  var order = {
    coupon: 'DIWALI20',
    items: [{ name: 'Tea', price: 100, qty: 1, gstRate: 18 }]
  };

  var printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.tax, 18);
  assert.equal(printed.discount, 0);
  assert.equal(printed.total, 118);
});

test('invoice resolves fractional gstRate using checkout rate rules', function () {
  var percentRate = invoice.computeInvoiceFigures({
    items: [{ name: 'Item', price: 100, qty: 1, gstRate: 5 }]
  });
  var fractionalRate = invoice.computeInvoiceFigures({
    items: [{ name: 'Item', price: 100, qty: 1, gstRate: 0.05 }]
  });

  assert.equal(percentRate.rows[0].gstPercent, 5);
  assert.equal(percentRate.tax, 5);
  assert.equal(fractionalRate.rows[0].gstPercent, 5);
  assert.equal(fractionalRate.tax, 5);
});
