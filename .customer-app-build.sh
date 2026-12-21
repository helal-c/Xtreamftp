#!/bin/sh
set -eu
mkdir -p downloads
cat .customer-apk-parts/part-01 .customer-apk-parts/part-02 > downloads/Customer-App-v1.7.14.apk
echo 'cbed229aec1f111d608ab62526adf08c2dacce5c4d068c0aaaa4c4ad499fb766  downloads/Customer-App-v1.7.14.apk' | sha256sum -c -
rm -r .customer-apk-parts
