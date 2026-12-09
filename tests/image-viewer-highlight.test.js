'use strict';


const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadImageViewerDefinition() {
    let definition = null;
    const context = {
        Ext: {
            define(className, definitionObject) {
                if (className === 'EdiromOnline.view.window.image.ImageViewer') {
                    definition = definitionObject;
                }
            }
        },
        EdiromOnline: {}
    };
    const source = fs.readFileSync(
        path.join(__dirname, '../../../../app/view/window/image/ImageViewer.js'),
        'utf8'
    );
    vm.runInNewContext(source, context, { filename: 'ImageViewer.js' });
    return definition;
}

class MockClassList {
    constructor(classes = []) {
        this.classes = new Set(classes);
    }

    add(...classes) {
        classes.forEach((name) => this.classes.add(name));
    }

    toggle(name, force) {
        if (force) this.classes.add(name);
        else this.classes.delete(name);
    }

    contains(name) {
        return this.classes.has(name);
    }
}

class MockElement {
    constructor({ attributes = {}, classes = [], parentNode = null } = {}) {
        this.attributes = new Map(Object.entries(attributes));
        this.classList = new MockClassList(classes);
        this.parentNode = parentNode;
    }

    getAttribute(name) {
        return this.attributes.has(name) ? this.attributes.get(name) : null;
    }
}

function createViewer(badges) {
    return {
        webComponent: {
            shadowRoot: {
                querySelectorAll(selector) {
                    assert.equal(selector, '[data-edirom-annot-id]');
                    return badges;
                }
            }
        },
        setAnnotationHighlight: loadImageViewerDefinition().setAnnotationHighlight
    };
}

function highlight(viewer, id) {
    viewer.setAnnotationHighlight({ type: 'annotation', id }, true);
}

function dehighlight(viewer, id) {
    viewer.setAnnotationHighlight({ type: 'annotation', id }, false);
}

test('hover highlights every badge of an annotation across zones, not unrelated badges', () => {
    const containerA = new MockElement({ classes: ['annotation'] });
    const containerB = new MockElement({ classes: ['annotation'] });
    const badgeA1 = new MockElement({
        attributes: { 'data-edirom-annot-id': 'anno1' },
        classes: ['annotIcon'],
        parentNode: containerA
    });
    const badgeA2 = new MockElement({
        attributes: { 'data-edirom-annot-id': 'anno1' },
        classes: ['annotIcon'],
        parentNode: containerB
    });
    const otherBadge = new MockElement({
        attributes: { 'data-edirom-annot-id': 'anno2' },
        classes: ['annotIcon'],
        parentNode: containerA
    });
    const viewer = createViewer([badgeA1, badgeA2, otherBadge]);

    highlight(viewer, 'anno1');

    for (const badge of [badgeA1, badgeA2]) {
        assert.equal(badge.classList.contains('combinedHighlight'), true);
    }
    assert.equal(containerA.classList.contains('highlighted'), true);
    assert.equal(containerB.classList.contains('highlighted'), true);
    assert.equal(otherBadge.classList.contains('combinedHighlight'), false);

    dehighlight(viewer, 'anno1');

    for (const badge of [badgeA1, badgeA2]) {
        assert.equal(badge.classList.contains('combinedHighlight'), false);
    }
    assert.equal(containerA.classList.contains('highlighted'), false);
    assert.equal(containerB.classList.contains('highlighted'), false);
});

test('hover ignores non-annotation zones and unknown ids', () => {
    const container = new MockElement({ classes: ['annotation'] });
    const badge = new MockElement({
        attributes: { 'data-edirom-annot-id': 'anno1' },
        classes: ['annotIcon'],
        parentNode: container
    });
    const viewer = createViewer([badge]);

    viewer.setAnnotationHighlight({ type: 'measure', id: 'anno1' }, true);
    highlight(viewer, 'missing');

    assert.equal(badge.classList.contains('combinedHighlight'), false);
    assert.equal(container.classList.contains('highlighted'), false);
});