            <div className="grid grid-cols-2 gap-3">
              <Field label="Labor rate">
                <NumberField
                  label="Default labor rate"
                  value={settings.laborRate}
                  max={10000}
                  onCommit={(laborRate) => updateSettings({ laborRate })}
                />
              </Field>
              <Field label="After hours rate" hint="Replaces normal rate when After hours is checked on a labor line.">
                <NumberField
                  label="After hours rate"
                  value={settings.afterHoursRate ?? 200}
                  max={10000}
                  onCommit={(afterHoursRate) => updateSettings({ afterHoursRate })}
                />
              </Field>
            </div>
            <Field label="Parts tax %" hint="Checked parts only. Labor is not taxed.">
              <NumberField
                label="Tax percent"
                value={settings.taxPercent}
                max={100}
                onCommit={(taxPercent) => updateSettings({ taxPercent })}
              />
            </Field>