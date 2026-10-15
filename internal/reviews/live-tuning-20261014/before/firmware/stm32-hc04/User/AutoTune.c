#include "AutoTune.h"
#include <string.h>
#include <stdlib.h>
#include <stdio.h>
#include <float.h>
#include <errno.h>

static const char *const names[] = {
    "AngleKp", "AngleKi", "AngleKd", "SpeedKp", "SpeedKi", "SpeedKd",
    "TurnKp", "TurnKi", "TurnKd", "Offset"
};
static const float upper[] = {20, 5, 20, 20, 5, 20, 20, 10, 20, 30};

static volatile float *parameter(volatile AT_State *s, unsigned i)
{
    switch (i) {
    case 0: return &s->angle.Kp;
    case 1: return &s->angle.Ki;
    case 2: return &s->angle.Kd;
    case 3: return &s->speed.Kp;
    case 4: return &s->speed.Ki;
    case 5: return &s->speed.Kd;
    case 6: return &s->turn.Kp;
    case 7: return &s->turn.Ki;
    case 8: return &s->turn.Kd;
    default: return &s->angle.OutOffset;
    }
}

void AT_Init(volatile AT_State *s)
{
    memset((void *)s, 0, sizeof(*s));
    s->angle.Kp = 5; s->angle.Ki = 0.1f; s->angle.Kd = 5;
    s->angle.OutMax = 100; s->angle.OutMin = -100;
    s->angle.OutOffset = 3;
    s->angle.ErrorIntMax = 600; s->angle.ErrorIntMin = -600;
    s->speed.Kp = 2; s->speed.Ki = 0.05f;
    s->speed.OutMax = 20; s->speed.OutMin = -20;
    s->speed.ErrorIntMax = 150; s->speed.ErrorIntMin = -150;
    s->turn.Kp = 4; s->turn.Ki = 3;
    s->turn.OutMax = 50; s->turn.OutMin = -50;
    s->turn.ErrorIntMax = 20; s->turn.ErrorIntMin = -20;
}

void AT_Stop(volatile AT_State *s, uint8_t fault)
{
    uint32_t lock = AT_Lock();
    s->running = 0;
    s->leftPWM = s->rightPWM = s->differencePWM = 0;
    s->angle.Out = s->speed.Out = s->turn.Out = 0;
    s->speed.Target = s->turn.Target = s->angle.Target = 0;
    if (fault && s->fault != AT_TIMING) s->fault = fault;
    AT_MotorsOff();
    AT_Unlock(lock);
}

void AT_Tick(volatile AT_State *s, uint32_t now)
{
    s->tick = now;
    if (s->running && (uint32_t)(now - s->lastHeartbeat) >= AT_HEARTBEAT_MS)
        AT_Stop(s, AT_HEARTBEAT);
    if (s->running && (!s->ready || (uint32_t)(now - s->sensorTick) > 30u))
        AT_Stop(s, AT_SENSOR);
}

void AT_SensorSample(volatile AT_State *s, float rawAngle, float angle,
                     uint32_t now, int valid)
{
    if (!valid || !(rawAngle >= -180 && rawAngle <= 180) ||
        !(angle >= -360 && angle <= 360)) {
        s->ready = s->uprightSamples = 0;
        AT_Stop(s, AT_SENSOR);
        return;
    }
    s->measuredAngle = angle;
    s->sensorTick = now;
    s->ready = 1;
    if (rawAngle > -10 && rawAngle < 10 && angle > -10 && angle < 10) {
        if (s->uprightSamples < 20) ++s->uprightSamples;
    } else s->uprightSamples = 0;
    if (angle > 50 || angle < -50 || rawAngle > 50 || rawAngle < -50) AT_Stop(s, AT_TILT);
}

static int number(const char *p, double *out)
{
    char *end;
    double value;
    const char *q = p;
    /* Decimal syntax only: reject whitespace, hex, NaN and infinity. */
    unsigned digits = 0;
    if (*q == '+' || *q == '-') ++q;
    while (*q >= '0' && *q <= '9') { ++q; ++digits; }
    if (*q == '.') {
        ++q;
        while (*q >= '0' && *q <= '9') { ++q; ++digits; }
    }
    if (!digits) return 0;
    if (*q == 'e' || *q == 'E') {
        ++q;
        if (*q == '+' || *q == '-') ++q;
        digits = 0;
        while (*q >= '0' && *q <= '9') { ++q; ++digits; }
        if (!digits) return 0;
    }
    if (*q) return 0;
    errno = 0;
    value = strtod(p, &end);
    if (errno || *end || !(value >= -FLT_MAX && value <= FLT_MAX)) return 0;
    *out = value;
    return 1;
}

void AT_Command(volatile AT_State *s, uint8_t port, char *body,
                char *reply, size_t capacity)
{
    char *parts[3], *p;
    unsigned count = 1, i;
    double value = 0;
    const char *error = NULL;
    uint32_t lock;
    if (!capacity) return;
    reply[0] = 0;
    parts[0] = body;
    for (p = body; *p; ++p) {
        if (*p == ',') {
            if (count == 3) { snprintf(reply, capacity, "E,format,frame\n"); return; }
            *p = 0; parts[count++] = p + 1;
        }
    }
    for (i = 0; i < count; ++i) {
        if (!*parts[i]) { snprintf(reply, capacity, "E,format,frame\n"); return; }
    }
    if (count == 2 && !strcmp(parts[0], "hb")) {
        if (strlen(parts[1]) > 20) return;
        for (p = parts[1]; *p; ++p) if (*p < '0' || *p > '9') return;
        lock = AT_Lock();
        if (s->running && s->owner == port) s->lastHeartbeat = s->tick;
        AT_Unlock(lock);
        return;
    }
    if (count == 2 && !strcmp(parts[0], "read")) {
        if (!strcmp(parts[1], "Version")) {
            snprintf(reply, capacity, "V,AutoTune-HC04,%s\n", AT_VERSION); return;
        }
        if (!strcmp(parts[1], "Status")) {
            uint32_t tick;
            unsigned run, owner, fault, ready;
            int left, right;
            lock = AT_Lock();
            tick = s->tick; run = s->running; owner = s->owner;
            fault = s->fault; ready = s->ready;
            left = s->leftPWM; right = s->rightPWM;
            AT_Unlock(lock);
            snprintf(reply, capacity, "S,%lu,%u,%u,%u,%d,%d,%u\n",
                     (unsigned long)tick, run, owner, fault, left, right, ready); return;
        }
        for (i = 0; i < 10; ++i) if (!strcmp(parts[1], names[i])) break;
        if (i == 10) { snprintf(reply, capacity, "E,unknown,read\n"); return; }
        lock = AT_Lock(); value = *parameter(s, i); AT_Unlock(lock);
        snprintf(reply, capacity, "P,%s,%.6f\n", names[i], (double)value); return;
    }
    if (count != 3) { snprintf(reply, capacity, "E,format,frame\n"); return; }
    if (!strcmp(parts[0], "slider")) {
        for (i = 0; i < 10; ++i) if (!strcmp(parts[1], names[i])) break;
        if (i == 10) { snprintf(reply, capacity, "E,unknown,slider\n"); return; }
        if (!number(parts[2], &value)) error = "number";
        else if (value < 0 || value > upper[i]) error = "range";
        lock = AT_Lock();
        if (!error) {
            if (s->running) error = "busy";
            else if (s->owner != port) error = "owner";
            else *parameter(s, i) = (float)value;
        }
        AT_Unlock(lock);
        snprintf(reply, capacity, error ? "E,%s,%s\n" : "OK,%s\n",
                 error ? error : names[i], names[i]); return;
    }
    if (strcmp(parts[0], "cmd") || strcmp(parts[2], "1") ||
        (strcmp(parts[1], "Stop") && strcmp(parts[1], "Start") && strcmp(parts[1], "Zero"))) {
        snprintf(reply, capacity, "E,unsupported,cmd\n"); return;
    }
    lock = AT_Lock();
    if (!strcmp(parts[1], "Stop")) {
        AT_Stop(s, AT_OK);
        s->owner = port;
        /* Timing faults require reset: an unreliable tick invalidates the watchdog. */
        if (s->fault != AT_TIMING) s->fault = AT_OK;
    } else if (s->owner != port) error = "owner";
    else if (s->running) error = "busy";
    else if (!strcmp(parts[1], "Zero")) {
        PID_Init((PID_t *)&s->angle); PID_Init((PID_t *)&s->speed); PID_Init((PID_t *)&s->turn);
        AT_Stop(s, AT_OK);
    } else if (s->fault) error = "fault";
    else if (!s->ready || s->uprightSamples < 20 ||
             (uint32_t)(s->tick - s->sensorTick) > 30u) error = "not-ready";
    else {
        PID_Init((PID_t *)&s->angle); PID_Init((PID_t *)&s->speed); PID_Init((PID_t *)&s->turn);
        /* Avoid a derivative kick from Actual1=0 when starting at a nonzero angle. */
        s->angle.Actual1 = s->measuredAngle;
        s->speed.Actual1 = (s->leftSpeed + s->rightSpeed) / 2;
        s->turn.Actual1 = s->leftSpeed - s->rightSpeed;
        s->differencePWM = 0;
        s->lastHeartbeat = s->tick; /* Watchdog starts even if no hb ever arrives. */
        s->running = 1;
    }
    AT_Unlock(lock);
    if (error) snprintf(reply, capacity, "E,%s,%s\n", error, parts[1]);
    else snprintf(reply, capacity, "OK,%s\n", parts[1]);
}

int AT_Byte(AT_Frame *f, uint8_t byte, uint32_t now)
{
    int expired = f->active && (uint32_t)(now - f->lastByte) > 200u;
    if (expired) { f->active = 0; f->length = 0; }
    if (byte == '[') { f->active = 1; f->length = 0; f->lastByte = now; return 0; }
    if (!f->active) return expired ? -1 : 0;
    f->lastByte = now;
    if (byte == ']') {
        f->data[f->length] = 0; f->active = 0;
        return 1;
    }
    if (byte < 32 || byte > 126 || f->length >= AT_FRAME_SIZE - 1) {
        f->active = 0; f->length = 0; return -1;
    }
    f->data[f->length++] = (char)byte;
    return 0;
}
