"""Train an on-device T-shirt sleeve classifier from the clothing-dataset.

Download https://github.com/alexeygrigorev/clothing-dataset (commercial use permitted
by its README), then run: python training/train_sleeves.py /path/to/clothing-dataset
Requires Pillow, numpy, scikit-learn. Never uploads inventory camera frames.
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC


def feature(path):
    a = np.asarray(Image.open(path).convert('L').resize((32, 32)), dtype=np.float32) / 255
    gx = np.zeros_like(a)
    gy = np.zeros_like(a)
    gx[:, 1:-1] = a[:, 2:] - a[:, :-2]
    gy[1:-1, :] = a[2:, :] - a[:-2, :]
    mag = np.hypot(gx, gy)
    bins = np.floor((np.arctan2(gy, gx) + np.pi) * 8 / (2 * np.pi)).astype(int) % 8
    hog = []
    for y in range(0, 32, 8):
        for x in range(0, 32, 8):
            h = np.bincount(bins[y:y+8, x:x+8].ravel(), weights=mag[y:y+8, x:x+8].ravel(), minlength=8)
            hog.extend((h / (sum(h) + 0.0001)).tolist())
    grid = a.reshape(8, 4, 8, 4).mean(axis=(1, 3)).ravel()
    return np.asarray(hog + grid.tolist(), dtype=np.float32)


def main(root):
    x, y = [], []
    for row in csv.DictReader(open(root / 'images.csv')):
        if row['label'] not in {'T-Shirt', 'Longsleeve'}:
            continue
        try:
            x.append(feature(root / 'images' / (row['image'] + '.jpg')))
            y.append(row['label'])
        except (OSError, ValueError):
            pass
    x, y = np.asarray(x), np.asarray(y)
    train, test = train_test_split(np.arange(len(y)), test_size=.25, random_state=42, stratify=y)
    scaler = StandardScaler().fit(x[train])
    model = SVC(C=10).fit(scaler.transform(x[train]), y[train])
    print(classification_report(y[test], model.predict(scaler.transform(x[test]))))
    # Fit all supplied images for the shipped weights after the independent test.
    scaler = StandardScaler().fit(x)
    model = SVC(C=10).fit(scaler.transform(x), y)
    output = Path(__file__).resolve().parent.parent / 'sleeve-model.json'
    output.write_text(json.dumps({
        'source': 'alexeygrigorev/clothing-dataset',
        'classes': model.classes_.tolist(),
        'mean': np.round(scaler.mean_, 5).tolist(),
        'scale': np.round(scaler.scale_, 5).tolist(),
        'vectors': np.round(model.support_vectors_, 2).tolist(),
        'weights': np.round(model.dual_coef_[0], 4).tolist(),
        'intercept': round(float(model.intercept_[0]), 5),
        'gamma': float(model._gamma),
    }, separators=(',', ':')))
    print('Wrote', output, output.stat().st_size, 'bytes')


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve())
