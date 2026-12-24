# Climate Lab 1.0.0

Open Apps → Climate Lab. Inputs, undo, redo, local v1 .kmclimate files up to 30 KB, CSV ranges and JSON assumptions use the shared Study controller. The three models run independently. Input variation changes the temperature difference, fan shutoff pressure or exterior diffuse illuminance by the selected fraction. These are sensitivity intervals with fixed remaining inputs. They carry no probability or measured uncertainty.

| Adapter | Boundary conditions | Reference check |
| --- | --- | --- |
| Thermal | Steady one-dimensional layers in series, no surface films | A 10 m² wall with 0.1 m thickness, conductivity 0.2 W/(m K) and 20 K difference loses 400 W. A hotter exterior reverses the sign. |
| Ventilation | Quadratic fan curve and steady straight duct with fixed air density, friction factor and end loss | Independent pressure bisection on 0 to 0.2 m³/s matches the analytical point. The reference room gives 590.57 m³/h. |
| Daylight | Uniform diffuse sky and horizontal sensor on the axis of a circular opening | The projected sky fraction is r²/(r²+h²). With r=1 m, h=2 m, 70% transmission and 10,000 lx outside, expect 1,400 lx. Compare midpoint integration at 8, 16, 32 and 64 intervals. |

The [adapters](../../sdk/environment.ts) reject invalid boundaries and missing fan data. [Reference tests](../../../tests/engineering85.test.ts) check signs, sensitivity, units and convergence. Direct sun, reflected light, air leakage, branches, transient heat, building energy and regulatory compliance are outside the models.
